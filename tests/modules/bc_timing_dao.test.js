import DAO from 'SuiteScripts/BlueCollar/CashFlow/modules/bc_timing_dao';
import Constants from 'SuiteScripts/BlueCollar/CashFlow/modules/bc_timing_constants';
import query from 'N/query';
import record from 'N/record';

jest.mock('N/log');
jest.mock('N/query');
jest.mock('N/record');

const { RTL_FIELDS: RTL, TIMING_TYPE, SOURCE_GROUP } = Constants;
const CONTRACT_ID = 500;
const PROJECT_ID = 9;

// In-memory revenue timing lines. Applies whatever equality / IS NULL filters
// the DAO puts in its WHERE clause, so a missing filter returns too many rows.
let lines;
const runFakeSuiteQL = ({ query: sql, params }) => {
    let next = 0;
    const filters = sql.split('WHERE')[1].split('ORDER BY')[0].split(' AND ').map((clause) => {
        const field = clause.trim().split(/\s+/)[0];
        return { field, value: /IS NULL/.test(clause) ? null : params[next++] };
    });
    const matches = lines.filter((l) => filters.every((f) => (l[f.field] ?? null) === f.value));
    return { asMappedResults: () => matches.map((l) => ({ id: l.id })) };
};

const revenueLine = (id, changeOrderId, sourceGroup) => ({
    id,
    [RTL.TRANSACTION]: CONTRACT_ID,
    [RTL.PROJECT]: PROJECT_ID,
    [RTL.TIMING_TYPE]: TIMING_TYPE.CASH_FLOW.id,
    [RTL.SOURCE_GROUP]: sourceGroup,
    [RTL.CHANGE_ORDER]: changeOrderId
});

const save = (overrides) => DAO.saveTimingLines({
    recordType: 'revenue',
    transactionId: CONTRACT_ID,
    projectId: PROJECT_ID,
    timingType: TIMING_TYPE.CASH_FLOW.id,
    ...overrides
});

beforeEach(() => {
    jest.clearAllMocks();
    lines = [
        revenueLine(1, 101, SOURCE_GROUP.CHANGE_ORDER.id),
        revenueLine(2, 102, SOURCE_GROUP.CHANGE_ORDER.id),
        revenueLine(3, 102, SOURCE_GROUP.CHANGE_ORDER.id),
        revenueLine(4, null, SOURCE_GROUP.BASE_CONTRACT.id)
    ];
    query.runSuiteQL.mockImplementation(runFakeSuiteQL);
    record.delete.mockImplementation(({ id }) => { lines = lines.filter((l) => l.id !== id); });
    const savedRecord = { setValue: jest.fn(), save: jest.fn(() => 99) };
    record.load.mockReturnValue(savedRecord);
    record.create.mockReturnValue(savedRecord);
});

describe('bc_timing_dao saveTimingLines', () => {
    it('keeps another change order\'s lines when both share a sales order', () => {
        save({
            sourceGroup: SOURCE_GROUP.CHANGE_ORDER.id,
            changeOrderId: 102,
            lines: [{ id: 2, amount: 5 }, { id: 3, amount: 5 }]
        });
        expect(lines.map((l) => l.id)).toEqual([1, 2, 3, 4]);
    });

    it('still deletes a line removed from the change order being saved', () => {
        save({
            sourceGroup: SOURCE_GROUP.CHANGE_ORDER.id,
            changeOrderId: 102,
            lines: [{ id: 2, amount: 10 }]
        });
        expect(lines.map((l) => l.id)).toEqual([1, 2, 4]);
    });

    it('leaves change order lines alone when the sales order schedule is saved', () => {
        save({
            sourceGroup: SOURCE_GROUP.BASE_CONTRACT.id,
            lines: [{ amount: 10 }]
        });
        expect(lines.map((l) => l.id)).toEqual([1, 2, 3]);
    });
});
