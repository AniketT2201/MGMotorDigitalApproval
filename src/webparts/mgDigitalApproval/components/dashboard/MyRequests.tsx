import * as React from 'react';
import { RequestsTable } from '../common/RequestsTable';
import { IMgDigitalApprovalProps } from '../IMgDigitalApprovalProps';
import { RequestDetails } from '../request/RequestDetails';
import { getRequests } from '../Services/BAL/RequestBAL';
import { IRequest, STATUS_OPTIONS } from '../utils/constants';
import { buildExportRows, filterRequests } from '../utils/helpers';
import { showError, showMessage } from '../utils/messages';
import { exportRowsToExcel } from '../utils/excelExport';

export interface IMyRequestsProps {
  appProps: IMgDigitalApprovalProps;
  onNewRequest: () => void;
  /** Open a draft / rework request in the form. */
  onEditRequest: (request: IRequest) => void;
}

/** Requests started by the logged-in user. */
export const MyRequests: React.FC<IMyRequestsProps> = (props) => {
  const [requests, setRequests] = React.useState<IRequest[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [selectedKey, setSelectedKey] = React.useState<string>('');
  const [search, setSearch] = React.useState<string>('');
  const [status, setStatus] = React.useState<string>('');

  const load = async (): Promise<void> => {
    setLoading(true);
    try {
      const result = await getRequests('mine', props.appProps);
      setRequests(result.requests);
      if (result.failedLists.length > 0) {
        showMessage('Some requests could not be loaded (' + result.failedLists.join(', ') + '). Please try again. If it continues, contact the SHIFT support team.');
      }
    } catch (error) {
      showError('Could not load your requests.', error);
    }
    setLoading(false);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => { load().catch(console.error); }, []);

  const filtered = filterRequests(requests, search, status, '');

  const handleExport = (): void => {
    if (filtered.length === 0) {
      showMessage('There are no requests to export.');
      return;
    }
    try {
      exportRowsToExcel('My Requests', buildExportRows(filtered), 'Requests');
    } catch (error) {
      showError('Could not create the Excel file.', error);
    }
  };

  return (
    <section className="page page-requests">
      <div className="panel">
        <h2>My Requests</h2>
        <div className="toolbar">
          <button className="btn" onClick={props.onNewRequest}>＋ New Request</button>
          <input className="search" type="search" placeholder="Search..." value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>): void => setSearch(e.target.value)} />
          <select style={{width: 'auto'}} value={status} onChange={(e: React.ChangeEvent<HTMLSelectElement>): void => setStatus(e.target.value)}>
            <option value="">All Status</option>
            {STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}
          </select>
          <button className="btn secondary" onClick={handleExport}>Export</button>
        </div>
        <RequestsTable requests={filterRequests(requests, search, status)} loading={loading} onView={setSelectedKey} showViewButton={false} />
      </div>
      <RequestDetails
        request={requests.filter((r) => r.key === selectedKey)[0]}
        appProps={props.appProps}
        onClose={(): void => setSelectedKey('')}
        onChanged={(): void => { load().catch(console.error); }}
        onEdit={props.onEditRequest}
      />
    </section>
  );
};
