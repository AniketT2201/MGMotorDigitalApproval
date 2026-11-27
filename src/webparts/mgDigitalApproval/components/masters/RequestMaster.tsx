
import * as React from 'react';
import { IMgDigitalApprovalProps } from '../IMgDigitalApprovalProps';
import { IRequestMasterRow } from '../utils/constants';
import {
  getRequestMasterRecords,
  addRequestMasterRecord,
  updateRequestMasterRecord
} from '../Services/BAL/MasterBAL';
import { showError } from '../utils/messages';
import '../styles/common.scss';

interface IRequestMasterProps {
  appProps: IMgDigitalApprovalProps;
}

interface IRequestMasterForm {
  requestType: string;
  subType: string;
  condition: string;
  status: string;
}

const EMPTY_FORM: IRequestMasterForm = {
  requestType: '',
  subType: '',
  condition: '',
  status: 'Active'
};

export const RequestMaster: React.FC<IRequestMasterProps> = ({ appProps }) => {
  const [records, setRecords] = React.useState<IRequestMasterRow[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [saving, setSaving] = React.useState<boolean>(false);

  const [search, setSearch] = React.useState<string>('');
  const [statusFilter, setStatusFilter] = React.useState<string>('All');

  const [formOpen, setFormOpen] = React.useState<boolean>(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [form, setForm] = React.useState<IRequestMasterForm>(EMPTY_FORM);
  const [successMessage, setSuccessMessage] = React.useState<string>('');
  const PAGE_SIZE = 10;
  const [currentPage, setCurrentPage] = React.useState<number>(1);

  const loadRecords = async (): Promise<void> => {
    try {
      setLoading(true);
      const data = await getRequestMasterRecords(appProps);
      setRecords(data);
    } catch (error) {
      showError('Could not load Request Master records.', error);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadRecords().catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAddForm = (): void => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setSuccessMessage('');
    setFormOpen(true);
  };

  const openEditForm = (record: IRequestMasterRow): void => {
    if (!record.id) return;

    setEditingId(record.id);
    setForm({
      requestType: record.requestType,
      subType: record.subType,
      condition: record.condition,
      status: record.status || 'Active'
    });
    setSuccessMessage('');
    setFormOpen(true);
  };

  const closeForm = (): void => {
    setFormOpen(false);
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
  };

  const handleChange = (
    field: keyof IRequestMasterForm,
    value: string
  ): void => {
    setForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSave = async (
    e: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    e.preventDefault();

    if (!form.requestType.trim()) {
      return;
    }

    try {
      setSaving(true);
      setSuccessMessage('');

      const data: IRequestMasterRow = {
        requestType: form.requestType.trim(),
        subType: form.subType.trim(),
        condition: form.condition.trim(),
        status: form.status
      };

      if (editingId !== null) {
        await updateRequestMasterRecord(editingId, data, appProps);
        setSuccessMessage('Request Master record updated successfully.');
      } else {
        await addRequestMasterRecord(data, appProps);
        setSuccessMessage('Request Master record added successfully.');
      }

      closeForm();
      await loadRecords();
    } catch (error) {
      showError('Could not save Request Master record.', error);
    } finally {
      setSaving(false);
    }
  };

  const filteredRecords = records.filter(record => {
    const searchText = search.trim().toLowerCase();

    const matchesSearch =
      !searchText ||
      record.requestType.toLowerCase().includes(searchText) ||
      record.subType.toLowerCase().includes(searchText) ||
      record.condition.toLowerCase().includes(searchText);

    const matchesStatus =
      statusFilter === 'All' ||
      (record.status || '').toLowerCase() === statusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const paginatedRecords = filteredRecords.slice(
  (currentPage - 1) * PAGE_SIZE,
  currentPage * PAGE_SIZE
  );

  React.useEffect(() => {
  setCurrentPage(1);
  }, [search, statusFilter]);

  return (
    <section className="page page-request-master">
      <div className="panel">
        <div className="request-master-header">
          <div>
            <h2>Request Master</h2>
            <p className="small muted">
              Manage request types, sub-request types and budget conditions.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={openAddForm}
          >
            + Add Request
          </button>
        </div>

        {successMessage && (
          <div className="notice">
            {successMessage}
          </div>
        )}

        {formOpen && (
          <div className="request-master-modal-backdrop">
            <div className="request-master-form request-master-modal">
            <h3>{editingId !== null ? 'Edit Request' : 'Add Request'}</h3>

            <form onSubmit={handleSave}>
              <div className="grid2">
                <div className="field">
                  <label>Request Type *</label>
                  <input
                    type="text"
                    value={form.requestType}
                    onChange={e => handleChange('requestType', e.target.value)}
                    required
                    disabled={saving}
                  />
                </div>

                <div className="field">
                  <label>Sub Request Type</label>
                  <input
                    type="text"
                    value={form.subType}
                    onChange={e => handleChange('subType', e.target.value)}
                    disabled={saving}
                  />
                </div>

                <div className="field">
                  <label>Request Budget Type (Condition)</label>
                  <input
                    type="text"
                    value={form.condition}
                    onChange={e => handleChange('condition', e.target.value)}
                    disabled={saving}
                  />
                </div>

                <div className="field">
                  <label>Status *</label>
                  <select
                    value={form.status}
                    onChange={e => handleChange('status', e.target.value)}
                    disabled={saving}
                    required
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="request-master-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving || !form.requestType.trim()}
                >
                  {saving ? 'Saving...' : editingId !== null ? 'Update' : 'Save'}
                </button>
              </div>
            </form>
          </div>
          </div>
        )}

        <div className="request-master-toolbar">
          <input
            style={{width: '300px'}}
            type="search"
            placeholder="Search request types..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <select
            // style={{width: 'auto'}}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        {loading ? (
          <div className="empty">Loading Request Master records...</div>
        ) : (
          <>
            <div className="request-master-table-wrap">
              <div className="small muted request-master-count">
                Showing {filteredRecords.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}
                {' - '}
                {Math.min(currentPage * PAGE_SIZE, filteredRecords.length)}
                {' of '}{filteredRecords.length} records
              </div>
              <table className="request-master-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Request Type</th>
                    <th>Sub Request Type</th>
                    <th>Condition</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedRecords.map((record, index) => (
                    <tr key={record.id}>
                      <td>{(currentPage - 1) * PAGE_SIZE + index + 1}</td>
                      <td>{record.requestType}</td>
                      <td>{record.subType || '-'}</td>
                      <td>{record.condition || '-'}</td>
                      <td>
                        <span
                          className={
                            'request-master-status ' +
                            ((record.status || '').toLowerCase() === 'active'
                              ? 'active'
                              : 'inactive')
                          }
                        >
                          {record.status || '-'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => openEditForm(record)}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}

                  {filteredRecords.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty">
                        No Request Master records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <div className="request-master-pagination">
                <button
                  type="button"
                  className="btn"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => prev - 1)}
                >
                  Previous
                </button>

                <span>Page {currentPage} of {totalPages}</span>

                <button
                  type="button"
                  className="btn"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(prev => prev + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
