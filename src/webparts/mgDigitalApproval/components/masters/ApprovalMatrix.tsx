import * as React from 'react';
import { IMgDigitalApprovalProps } from '../IMgDigitalApprovalProps';
import {
    IApprovalMatrixRecord,
  IRequestMasterRow,
  WF_DOA,
  WF_FLEXIBLE,
  WF_STANDARD
} from '../utils/constants';
import {
  getApprovalMatrixRecords,
  getDepartmentMasterLookupOptions,
  addApprovalMatrixRecord,
  updateApprovalMatrixRecord,
  getRequestMasterRecords
} from '../Services/BAL/MasterBAL';
import { showError } from '../utils/messages';
import '../styles/common.scss';

interface IApprovalMatrixProps {
  appProps: IMgDigitalApprovalProps;
}

interface IApprovalMatrixForm {
  requestTypeId: string;
  requestType: string;
  conditionId: string;
  condition: string;
  wfType: string;
  departmentId: string;
  department: string;
  levels: string[];
}

interface IDepartmentMasterOption {
  id: number;
  department: string;
  status?: string;
}

const PAGE_SIZE = 10;
const LEVEL_COUNT = 16;
const WORKFLOW_TYPES = [WF_FLEXIBLE, WF_DOA, WF_STANDARD];
const EMPTY_FORM: IApprovalMatrixForm = {
  requestTypeId: '',
  requestType: '',
  conditionId: '',
  condition: '',
  wfType: WF_FLEXIBLE,
  departmentId: '',
  department: '',
  levels: Array(LEVEL_COUNT).fill('')
};

function isActive(value?: string): boolean {
  return (value || '').trim().toLowerCase() === 'active';
}

function uniqueRequestTypes(rows: IRequestMasterRow[], currentId?: string): IRequestMasterRow[] {
  const result: IRequestMasterRow[] = [];
  const seen: string[] = [];
  const current = rows.find(r => String(r.id || '') === String(currentId || ''));
  const ordered = current ? [current].concat(rows.filter(r => r.id !== current.id)) : rows;

  ordered.forEach(row => {
    const label = (row.requestType || '').trim();
    if (row.id && label && seen.indexOf(label.toLowerCase()) === -1) {
      seen.push(label.toLowerCase());
      result.push(row);
    }
  });
  return result;
}

function uniqueConditions(
  rows: IRequestMasterRow[],
  requestType: string,
  currentId?: string
): IRequestMasterRow[] {
  const matching = rows.filter(r =>
    r.requestType.trim().toLowerCase() === requestType.trim().toLowerCase()
  );
  const current = matching.find(r => String(r.id || '') === String(currentId || ''));
  const ordered = current ? [current].concat(matching.filter(r => r.id !== current.id)) : matching;
  const result: IRequestMasterRow[] = [];
  const seen: string[] = [];

  ordered.forEach(row => {
    if (!row.id) return;
    const label = (row.condition || '').trim();
    const key = label.toLowerCase();
    if (seen.indexOf(key) === -1) {
      seen.push(key);
      result.push(row);
    }
  });
  return result;
}

export const ApprovalMatrix: React.FC<IApprovalMatrixProps> = ({ appProps }) => {
  const [records, setRecords] = React.useState<IApprovalMatrixRecord[]>([]);
  const [masterRecords, setMasterRecords] = React.useState<IRequestMasterRow[]>([]);
  const [departments, setDepartments] = React.useState<IDepartmentMasterOption[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [saving, setSaving] = React.useState<boolean>(false);
  const [search, setSearch] = React.useState<string>('');
  const [wfTypeFilter, setWfTypeFilter] = React.useState<string>('All');
  const [formOpen, setFormOpen] = React.useState<boolean>(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [form, setForm] = React.useState<IApprovalMatrixForm>({ ...EMPTY_FORM });
  const [successMessage, setSuccessMessage] = React.useState<string>('');
  const [currentPage, setCurrentPage] = React.useState<number>(1);

  const loadPageData = async (): Promise<void> => {
    try {
      setLoading(true);
      const [matrixRows, requestRows, departmentRows] = await Promise.all([
        getApprovalMatrixRecords(appProps),
        getRequestMasterRecords(appProps),
        getDepartmentMasterLookupOptions(appProps)
      ]);
      setRecords(matrixRows);
      setMasterRecords(requestRows);
      setDepartments(departmentRows);
    } catch (error) {
      showError('Could not load Approval Matrix records or lookup options.', error);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadPageData().catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeMasterRecords = masterRecords.filter(r => isActive(r.status));
  const requestTypeSource = activeMasterRecords.slice();
  const currentRequestTypeRow = masterRecords.find(r => String(r.id || '') === form.requestTypeId);
  if (currentRequestTypeRow && !requestTypeSource.some(r => r.id === currentRequestTypeRow.id)) {
    requestTypeSource.unshift(currentRequestTypeRow);
  }
  const requestTypeOptions = uniqueRequestTypes(requestTypeSource, form.requestTypeId);

  const conditionSource = activeMasterRecords.slice();
  const currentConditionRow = masterRecords.find(r => String(r.id || '') === form.conditionId);
  if (currentConditionRow && !conditionSource.some(r => r.id === currentConditionRow.id)) {
    conditionSource.unshift(currentConditionRow);
  }
  const conditionOptions = uniqueConditions(
    conditionSource,
    form.requestType,
    form.conditionId
  );

  const openAddForm = (): void => {
    const firstType = uniqueRequestTypes(activeMasterRecords)[0];
    const firstCondition = firstType
      ? uniqueConditions(activeMasterRecords, firstType.requestType)[0]
      : undefined;
    const firstDepartment = departments[0];

    setEditingId(null);
    setSuccessMessage('');
    setForm({
      ...EMPTY_FORM,
      requestTypeId: firstType?.id ? String(firstType.id) : '',
      requestType: firstType?.requestType || '',
      conditionId: firstCondition?.id ? String(firstCondition.id) : '',
      condition: firstCondition?.condition || '',
      departmentId: firstDepartment?.id ? String(firstDepartment.id) : '',
      department: firstDepartment?.department || ''
    });
    setFormOpen(true);
  };

  const openEditForm = (record: any): void => {
    if (!record.id) return;

    setEditingId(record.id);
    setSuccessMessage('');
    setForm({
      requestTypeId: record.requestTypeId ? String(record.requestTypeId) : '',
      requestType: record.requestType || '',
      conditionId: record.conditionId ? String(record.conditionId) : '',
      condition: record.condition || '',
      wfType: record.wfType || WF_FLEXIBLE,
      departmentId: record.departmentId ? String(record.departmentId) : '',
      department: record.department || '',
      levels: Array.from({ length: LEVEL_COUNT }, (_, index) => record.levels?.[index] || '')
    });
    setFormOpen(true);
  };

  const closeForm = (): void => {
    setFormOpen(false);
    setEditingId(null);
    setForm({ ...EMPTY_FORM, levels: Array(LEVEL_COUNT).fill('') });
  };

  const handleRequestTypeChange = (e: React.ChangeEvent<HTMLSelectElement>): void => {
    const selected = masterRecords.find(r => String(r.id) === e.target.value);
    if (!selected) {
      setForm(prev => ({ ...prev, requestTypeId: '', requestType: '', conditionId: '', condition: '' }));
      return;
    }
    const conditionsForType = uniqueConditions(activeMasterRecords, selected.requestType);
    const firstCondition = conditionsForType[0];
    setForm(prev => ({
      ...prev,
      requestTypeId: String(selected.id),
      requestType: selected.requestType,
      conditionId: firstCondition?.id ? String(firstCondition.id) : '',
      condition: firstCondition?.condition || ''
    }));
  };

  const handleConditionChange = (e: React.ChangeEvent<HTMLSelectElement>): void => {
    const selected = masterRecords.find(r => String(r.id) === e.target.value);
    setForm(prev => ({
      ...prev,
      conditionId: selected?.id ? String(selected.id) : '',
      condition: selected?.condition || ''
    }));
  };

  const handleDepartmentChange = (e: React.ChangeEvent<HTMLSelectElement>): void => {
    const selected = departments.find(d => String(d.id) === e.target.value);
    setForm(prev => ({
      ...prev,
      departmentId: selected?.id ? String(selected.id) : '',
      department: selected?.department || ''
    }));
  };

  const handleLevelChange = (index: number, value: string): void => {
    setForm(prev => {
      const levels = prev.levels.slice();
      levels[index] = value;
      return { ...prev, levels };
    });
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();

    if (!form.requestTypeId || !form.departmentId || !form.wfType) return;

    try {
      setSaving(true);
      setSuccessMessage('');
      const data = {
        requestTypeId: Number(form.requestTypeId),
        conditionId: form.conditionId ? Number(form.conditionId) : null,
        departmentId: Number(form.departmentId),
        wfType: form.wfType,
        levels: Array.from({ length: LEVEL_COUNT }, (_, index) => form.levels[index] || '')
      };

      const wasEditing = editingId !== null;
      if (wasEditing) {
        await updateApprovalMatrixRecord(editingId as number, data, appProps);
      } else {
        await addApprovalMatrixRecord(data, appProps);
      }

      closeForm();
      await loadPageData();
      setSuccessMessage(wasEditing
        ? 'Approval Matrix record updated successfully.'
        : 'Approval Matrix record added successfully.');
    } catch (error) {
      showError('Could not save Approval Matrix record.', error);
    } finally {
      setSaving(false);
    }
  };

  const filteredRecords = records.filter(record => {
    const query = search.trim().toLowerCase();
    const levelText = (record.levels || []).join(' ').toLowerCase();
    const matchesSearch = !query || [
      record.requestType,
      record.condition,
      record.wfType,
      record.department,
      levelText
    ].some(value => String(value || '').toLowerCase().includes(query));
    const matchesWorkflow = wfTypeFilter === 'All' || record.wfType === wfTypeFilter;
    return matchesSearch && matchesWorkflow;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const paginatedRecords = filteredRecords.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  React.useEffect(() => {
    setCurrentPage(1);
  }, [search, wfTypeFilter]);

  const departmentOptions = departments.slice();
  if (form.departmentId && !departmentOptions.some(d => String(d.id) === form.departmentId)) {
    const currentRecord = records.find(r => r.id === editingId);
    if (currentRecord?.departmentId) {
      departmentOptions.unshift({
        id: currentRecord.departmentId,
        department: currentRecord.department
      });
    }
  }

  return (
    <section className="page page-approval-matrix">
      <div className="panel">
        <div className="approval-matrix-header">
          <div>
            <h2>Approval Matrix</h2>
            <p className="small muted">Manage workflow routing and approval levels for each department.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openAddForm}>
            + Add Matrix
          </button>
        </div>

        {successMessage && <div className="notice">{successMessage}</div>}

        {formOpen && (
          <div className="approval-matrix-modal-backdrop">
            <div className="approval-matrix-form approval-matrix-modal">
              <h3>{editingId !== null ? 'Edit Approval Matrix' : 'Add Approval Matrix'}</h3>
              <form onSubmit={handleSave}>
                <div className="grid2">
                  <div className="field">
                    <label>Request Type *</label>
                    <select value={form.requestTypeId} onChange={handleRequestTypeChange} required disabled={saving}>
                      <option value="">-- Select Request Type --</option>
                      {requestTypeOptions.map(row => (
                        <option key={row.id} value={row.id}>{row.requestType}</option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label>Condition *</label>
                    <select value={form.conditionId} onChange={handleConditionChange} disabled={saving || !form.requestType}>
                      <option value="">-- Select Condition --</option>
                      {conditionOptions.map(row => (
                        <option key={row.id} value={row.id}>
                          {row.condition || '-- No Condition --'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label>Workflow Type *</label>
                    <select value={form.wfType} onChange={e => setForm(prev => ({ ...prev, wfType: e.target.value }))} required disabled={saving}>
                      <option value="">-- Select Workflow Type --</option>
                      {WORKFLOW_TYPES.map(value => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </div>

                  <div className="field">
                    <label>Department *</label>
                    <select value={form.departmentId} onChange={handleDepartmentChange} required disabled={saving}>
                      <option value="">-- Select Department --</option>
                      {departmentOptions.map(row => (
                        <option key={row.id} value={row.id}>{row.department}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="approval-matrix-levels-heading">
                  <h4>Approval Levels</h4>
                  <span className="small muted">Enter role names in routing order.</span>
                </div>
                <div className="approval-matrix-levels-grid">
                  {Array.from({ length: LEVEL_COUNT }, (_, index) => (
                    <div className="field" key={index}>
                      <label>Level {index + 1}</label>
                      <input
                        type="text"
                        value={form.levels[index] || ''}
                        onChange={e => handleLevelChange(index, e.target.value)}
                        disabled={saving}
                        placeholder={`Level ${index + 1}`}
                      />
                    </div>
                  ))}
                </div>

                <div className="approval-matrix-actions">
                  <button type="button" className="btn" onClick={closeForm} disabled={saving}>Cancel</button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving || !form.requestTypeId || !form.departmentId || !form.wfType}
                  >
                    {saving ? 'Saving...' : editingId !== null ? 'Update' : 'Save'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="approval-matrix-toolbar">
          <input
            type="search"
            placeholder="Search request type, condition, department, role..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select value={wfTypeFilter} onChange={e => setWfTypeFilter(e.target.value)}>
            <option value="All">All Workflow Types</option>
            {WORKFLOW_TYPES.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="empty">Loading Approval Matrix records...</div>
        ) : (
          <>
            <div className="small muted approval-matrix-count">
              Showing {filteredRecords.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}
              {' - '}{Math.min(currentPage * PAGE_SIZE, filteredRecords.length)}
              {' of '}{filteredRecords.length} records
            </div>

            <div className="approval-matrix-table-wrap">
              <table className="approval-matrix-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Request Type</th>
                    <th>Condition</th>
                    <th>Workflow Type</th>
                    <th>Department</th>
                    <th>Approval Levels</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRecords.map((record, index) => (
                    <tr key={record.id}>
                      <td>{(currentPage - 1) * PAGE_SIZE + index + 1}</td>
                      <td>{record.requestType || '-'}</td>
                      <td>{record.condition || '-'}</td>
                      <td>{record.wfType || '-'}</td>
                      <td>{record.department || '-'}</td>
                      <td>
                        {(record.levels || []).map((role: string, levelIndex: number) =>
                          role ? `L${levelIndex + 1}: ${role}` : ''
                        ).filter(Boolean).join('  |  ') || '-'}
                      </td>
                      <td>
                        <button type="button" className="btn btn-sm" onClick={() => openEditForm(record)}>
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredRecords.length === 0 && (
                    <tr>
                      <td colSpan={7} className="empty">No Approval Matrix records found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="approval-matrix-pagination">
              <button
                type="button"
                className="btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => prev - 1)}
              >Previous</button>
              <span>Page {currentPage} of {totalPages}</span>
              <button
                type="button"
                className="btn"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(prev => prev + 1)}
              >Next</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
