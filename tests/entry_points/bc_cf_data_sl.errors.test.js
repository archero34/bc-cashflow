import Suitelet from 'SuiteScripts/BlueCollar/CashFlow/entry_points/bc_cf_data_sl';
import query from 'N/query';
import log from 'N/log';

jest.mock('N/log');
jest.mock('N/query');
jest.mock('N/url');

const RAW_ERROR = 'Search error occurred: Record customrecord_x was not found.';

const request = (action) => {
    let body;
    Suitelet.onRequest({
        request: { method: 'GET', parameters: { action, projectId: '7' } },
        response: { setHeader: jest.fn(), write: ({ output }) => { body = JSON.parse(output); } }
    });
    return body;
};

const failWhen = (shouldFail) => query.runSuiteQL.mockImplementation(({ query: sql }) => {
    if (shouldFail(sql)) throw new Error(RAW_ERROR);
    return { asMappedResults: () => [] };
});

beforeEach(() => jest.clearAllMocks());

describe('bc_cf_data_sl when a query fails', () => {
    it.each(['combined', 'cost', 'revenue', 'portfolio'])(
        '%s reports an error instead of $0', (action) => {
            failWhen(() => true);
            const body = request(action);
            expect(body.ok).toBe(false);
            expect(body.error).toMatch(/could not be loaded/i);
            expect(body.error).not.toContain('customrecord');
            expect(log.error.mock.calls[0][0].details).toContain(RAW_ERROR);
        }
    );

    it.each([
        ['combined', 'total_amount'],
        ['combined', 'rev_total'],
        ['cost', 'total_amount'],
        ['revenue', 'total_amount'],
        ['revenue', 'bucket'],
        ['portfolio', 'rev_total']
    ])('%s reports an error when its %s query alone fails', (action, column) => {
        failWhen((sql) => new RegExp(`AS ${column}\\b`, 'i').test(sql));
        expect(request(action).ok).toBe(false);
    });

    it.each(['combined', 'cost', 'revenue', 'portfolio'])(
        '%s still loads when only the date picker bounds fail', (action) => {
            failWhen((sql) => /AS min_period/i.test(sql));
            expect(request(action).ok).toBe(true);
        }
    );

    it('a project with no forecast still loads as zero', () => {
        failWhen(() => false);
        const body = request('revenue');
        expect(body.ok).toBe(true);
        expect(body.kpis.totalRevenue).toBe(0);
    });
});
