import SPCRUDOPS from '../DAL/SPCRUDOPS';
import { IMgDigitalApprovalProps } from '../../IMgDigitalApprovalProps';
import { ACTIVE_STATUS, IApprovalMatrixRecord, IApprovalMatrixSaveData, IDepartmentMasterLookupOption, IDOAMasterRow, IMatrixRow, IPerson, IRequestMasterRow, LIST_NAMES, LOOKUP_SHOWS } from '../../utils/constants';
import { clean, escapeOData } from '../../utils/helpers';
import { createItem, updateItem } from './RequestBAL';
import { throwUserError } from '../../utils/messages';

/**
 * MasterBAL – reads the master lists (Request Master, Department Master, Approval Matrix,
 * Approver Role Master) and employee data from UserMaster (parent site).
 * Nothing here has a hardcoded fallback: if a list cannot be read, the error is thrown
 * and the screen shows it.
 */

const NO_ORDER = { column: '', isAscending: true };
const ACTIVE_FILTER = "Status eq '" + ACTIVE_STATUS + "'";

/** Reads a lookup (item.Column.Shows) or text (item.Column) value. */
function lookupText(item: any, column: string, shows: string): string {
  const value = item[column];
  return value && typeof value === 'object' ? clean(value[shows]) : clean(value);
}

/** Adds "Column/Shows" to $select and "Column" to $expand for a lookup column ('' shows = plain text). */
function addColumn(select: string[], expand: string[], column: string, shows: string): void {
  if (shows) {
    select.push(column + '/' + shows);
    expand.push(column);
  } else {
    select.push(column);
  }
}

/* ------------------------------------------------------------------ */
/* Request Master: Request Type -> Sub Type -> Condition (active rows)  */
/* ------------------------------------------------------------------ */

export async function getRequestMaster(props: IMgDigitalApprovalProps): Promise<IRequestMasterRow[]> {
  const dal = await SPCRUDOPS();
  const rows = await dal.getData(
    LIST_NAMES.requestMaster, 'Id,RequestType,SubType,Condition,Status', '', ACTIVE_FILTER, NO_ORDER, props
  );
  return rows
    .map((r): IRequestMasterRow => ({
      requestType: clean(r.RequestType),
      subType: clean(r.SubType),
      condition: clean(r.Condition)
    }))
    .filter((r) => !!r.requestType);
}

export async function getRequestMasterRecords(props: IMgDigitalApprovalProps): Promise<IRequestMasterRow[]> {
  const dal = await SPCRUDOPS();
  const rows = await dal.getData(
    LIST_NAMES.requestMaster,
    'Id,RequestType,SubType,Condition,Status',
    '',
    '',
    NO_ORDER,
    props
  );

  return rows
    .map((r): IRequestMasterRow => ({
      id: Number(r.Id),
      requestType: clean(r.RequestType),
      subType: clean(r.SubType),
      condition: clean(r.Condition),
      status: clean(r.Status)
    }))
    .filter((r) => !!r.requestType);
}

// Add record
export async function addRequestMasterRecord(
  data: IRequestMasterRow,
  props: IMgDigitalApprovalProps
): Promise<number> {
  return createItem(LIST_NAMES.requestMaster, {
    RequestType: clean(data.requestType),
    SubType: clean(data.subType),
    Condition: clean(data.condition),
    Status: clean(data.status)
  }, props);
}

// Update record
export async function updateRequestMasterRecord(
  id: number,
  data: IRequestMasterRow,
  props: IMgDigitalApprovalProps
): Promise<void> {
  await updateItem(LIST_NAMES.requestMaster, id, {
    RequestType: clean(data.requestType),
    SubType: clean(data.subType),
    Condition: clean(data.condition),
    Status: clean(data.status)
  }, props);
}

/* ------------------------------------------------------------------ */
/* Departments (active, no duplicates)                                  */
/* ------------------------------------------------------------------ */

export async function getDepartments(props: IMgDigitalApprovalProps): Promise<string[]> {
  const dal = await SPCRUDOPS();
  const rows = await dal.getData(
    LIST_NAMES.departments, 'Id,Department,Status', '', ACTIVE_FILTER,
    { column: 'Department', isAscending: true }, props
  );
  const names: string[] = [];
  rows.forEach((r) => {
    const name = clean(r.Department);
    if (name && names.indexOf(name) < 0) {
      names.push(name);
    }
  });
  return names;
}

export async function getDepartmentHead(department: string, props: IMgDigitalApprovalProps): Promise<any> {
  const dal = await SPCRUDOPS();
  const rows = await dal.getRootData(
    LIST_NAMES.department,
    'Id,Department,DepartmentHead/Id,DepartmentHead/Title,DepartmentHead/EMail',
    'DepartmentHead',
    "Department eq '" + escapeOData(department) + "'",
    { column: 'Department', isAscending: true },
    props
  );

  if (!rows || rows.length !== 1) {
    throwUserError(
      rows && rows.length > 1
        ? 'Multiple department records found for: ' + department
        : 'Department not found in Departments list: ' + department
    );
  }

  return rows[0].DepartmentHead;
}

export async function getLeadershipApprover(department: string, props: IMgDigitalApprovalProps): Promise<any> {
  const dal = await SPCRUDOPS();
  const rows = await dal.getRootData(
    LIST_NAMES.leadershipApprovers,
    'Id,Department/Id,Department/Department,Role,User/Id,User/Title,User/EMail',
    'Department,User',
    "Department/Department eq '" + escapeOData(department) + "' and Role eq 'StaffHead'",
    { column: 'Department', isAscending: true },
    props
  );

  if (!rows || rows.length !== 1) {
    throwUserError(
      rows && rows.length > 1
        ? 'Multiple StaffHead records found for department: ' + department
        : 'StaffHead not found for department: ' + department
    );
  }

  const user = rows[0].User;

  if (!user || !clean(user.EMail)) {
    throwUserError(
      'StaffHead User email is missing for department: ' + department
    );
  }
  return user;
}
/* ------------------------------------------------------------------ */
/* Approval Matrix: one row = one route (Level1..Level16 = role names)  */
/* ------------------------------------------------------------------ */

export async function getApprovalMatrix(props: IMgDigitalApprovalProps): Promise<IMatrixRow[]> {
  const dal = await SPCRUDOPS();
  const select: string[] = ['Id', 'WFType'];
  const expand: string[] = [];
  addColumn(select, expand, 'RequestType', LOOKUP_SHOWS.matrixRequestType);
  addColumn(select, expand, 'Condition', LOOKUP_SHOWS.matrixCondition);
  addColumn(select, expand, 'Department', LOOKUP_SHOWS.matrixDepartment);
  
  // Dynamically discover Level columns
  const fields = await dal.getListFields(LIST_NAMES.approvalMatrix, props);

  const levels = fields
    .map((f: any) => f.InternalName)
    .filter((name: string) => /^Level\d+$/.test(name))
    .sort((a: string, b: string) =>
      Number(a.replace('Level', '')) - Number(b.replace('Level', ''))
    );

  // Add dynamically discovered columns to the existing query
  select.push(...levels);

  const rows = await dal.getData(
    LIST_NAMES.approvalMatrix, select.join(','), expand.join(','), '', NO_ORDER, props
  );

  return rows.map((r): IMatrixRow => ({
    requestType: lookupText(r, 'RequestType', LOOKUP_SHOWS.matrixRequestType),
    condition: lookupText(r, 'Condition', LOOKUP_SHOWS.matrixCondition),
    wfType: clean(r.WFType),
    department: lookupText(r, 'Department', LOOKUP_SHOWS.matrixDepartment),
    levels: levels.map((c) => clean(r[c])).filter((v) => !!v)
  }));
}

const APPROVAL_MATRIX_LEVEL_COLUMNS: string[] = Array.from(
  { length: 16 },
  (_, index) => 'Level' + (index + 1)
);

function approvalMatrixLookupId(item: any, column: string): number {
  const value = item ? item[column] : undefined;
  const id = value && typeof value === 'object' ? value.Id : item ? item[column + 'Id'] : 0;
  return Number(id) || 0;
}

function approvalMatrixLookupText(item: any, column: string, showColumn: string): string {
  const value = item ? item[column] : undefined;
  return value && typeof value === 'object'
    ? clean(value[showColumn])
    : clean(value);
}

/** Reads full Approval Matrix records for the CRUD page. Does not change getApprovalMatrix(). */
export async function getApprovalMatrixRecords(
  props: IMgDigitalApprovalProps
): Promise<IApprovalMatrixRecord[]> {
  const dal = await SPCRUDOPS();
  const select = [
    'Id',
    'WFType',
    'RequestType/Id', 'RequestType/RequestType',
    'Condition/Id', 'Condition/Condition',
    'Department/Id', 'Department/Department'
  ].concat(APPROVAL_MATRIX_LEVEL_COLUMNS);
  const rows = await dal.getData(
    LIST_NAMES.approvalMatrix,
    select.join(','),
    'RequestType,Condition,Department',
    '',
    { column: 'Id', isAscending: false },
    props
  );

  return rows.map((row: any): IApprovalMatrixRecord => ({
    id: Number(row.Id),
    requestTypeId: approvalMatrixLookupId(row, 'RequestType'),
    requestType: approvalMatrixLookupText(row, 'RequestType', 'RequestType'),
    conditionId: approvalMatrixLookupId(row, 'Condition'),
    condition: approvalMatrixLookupText(row, 'Condition', 'Condition'),
    wfType: clean(row.WFType),
    departmentId: approvalMatrixLookupId(row, 'Department'),
    department: approvalMatrixLookupText(row, 'Department', 'Department'),
    levels: APPROVAL_MATRIX_LEVEL_COLUMNS.map(column => clean(row[column]))
  })).filter((row: IApprovalMatrixRecord) => !!row.id);
}

/** Returns active DepartmentMaster rows, including the SharePoint item ID for the lookup. */
export async function getDepartmentMasterLookupOptions(
  props: IMgDigitalApprovalProps
): Promise<IDepartmentMasterLookupOption[]> {
  const dal = await SPCRUDOPS();
  const rows = await dal.getData(
    LIST_NAMES.departments,
    'Id,Department,Status',
    '',
    "Status eq 'Active'",
    { column: 'Department', isAscending: true },
    props
  );

  return rows.map((row: any): IDepartmentMasterLookupOption => ({
    id: Number(row.Id),
    department: clean(row.Department),
    status: clean(row.Status)
  })).filter((row: IDepartmentMasterLookupOption) => !!row.id && !!row.department);
}

function buildApprovalMatrixFields(data: IApprovalMatrixSaveData): any {
  if (!data.requestTypeId || !data.departmentId || !clean(data.wfType)) {
    throw new Error('Request Type, Workflow Type and Department are required.');
  }

  const fields: any = {
    RequestTypeId: data.requestTypeId,
    ConditionId: data.conditionId || null,
    WFType: clean(data.wfType),
    DepartmentId: data.departmentId
  };

  APPROVAL_MATRIX_LEVEL_COLUMNS.forEach((column, index) => {
    fields[column] = clean(data.levels && data.levels[index]);
  });

  // Title is intentionally omitted because the Approval Matrix Title column is unused.
  return fields;
}

export async function addApprovalMatrixRecord(
  data: IApprovalMatrixSaveData,
  props: IMgDigitalApprovalProps
): Promise<void> {
  const dal = await SPCRUDOPS();
  await dal.insertData(
    LIST_NAMES.approvalMatrix,
    buildApprovalMatrixFields(data),
    props
  );
}

export async function updateApprovalMatrixRecord(
  itemId: number,
  data: IApprovalMatrixSaveData,
  props: IMgDigitalApprovalProps
): Promise<void> {
  if (!Number.isInteger(itemId) || itemId <= 0) {
    throw new Error('A valid Approval Matrix item ID is required.');
  }
  const dal = await SPCRUDOPS();
  await dal.updateData(
    LIST_NAMES.approvalMatrix,
    itemId,
    buildApprovalMatrixFields(data),
    props
  );
}


/**
 * Gets the current global counter, increments it,
 * updates SharePoint, and returns the new sequence.
 *
 * MGShiftRequestCounter:
 *   FormatRequest = GLOBAL
 *   Counter       = 126
 */
export async function getNextRequestSequence(props: IMgDigitalApprovalProps): Promise<number> {
  const dal = await SPCRUDOPS();
  const rows = await dal.getData(
    LIST_NAMES.requestNumberCounter,
    'Id,FormatRequest,Counter',
    '',
    "",
    NO_ORDER,
    props
  );
  if (rows.length !== 1) {
    throw new Error('Please configure exactly one GLOBAL counter in MGShiftRequestCounter.');
  }
  const counterItem = rows[0];
  const currentCounter = Number(clean(counterItem.Counter));
  if (!Number.isSafeInteger(currentCounter) || currentCounter < 0) {
    throw new Error('The global request counter is invalid. Please check MGShiftRequestCounter.');
  }
  const nextCounter = currentCounter + 1;
  await updateItem(
    LIST_NAMES.requestNumberCounter,
    Number(counterItem.Id),
    { Counter: String(nextCounter) },
    props
  );
  return nextCounter;
}

/* ----------------------------------------------------------------------- */
/* DOA Approval Matrix: one row = one route (Level1..Level7 = role names)  */
/* ----------------------------------------------------------------------- */

export async function getDOAMaster(props: IMgDigitalApprovalProps): Promise<IDOAMasterRow[]> {
  const dal = await SPCRUDOPS();
  const select: string[] = ['Id'];
  const expand: string[] = [];
  addColumn(select, expand, 'Department', LOOKUP_SHOWS.doaDepartment);
  addColumn(select, expand, 'Condition', LOOKUP_SHOWS.doaCondition);
  const levels: string[] = [];
  for (let i = 1; i <= 7; i++) {
    levels.push('Level' + i);
  }

  const rows = await dal.getData(
    LIST_NAMES.doaMaster, select.concat(levels).join(','), expand.join(','), '', NO_ORDER, props
  );

  return rows.map((r): IDOAMasterRow => ({
    department: lookupText(r, 'Department', LOOKUP_SHOWS.doaDepartment),
    condition: lookupText(r, 'Condition', LOOKUP_SHOWS.doaCondition),
    levels: levels.map((column) => clean(r[column])).filter((role) => !!role)
  }));
}

/* ------------------------------------------------------------------ */
/* Approver Role Master: role + department -> user                      */
/* ------------------------------------------------------------------ */

export interface IApproverRoleRow {
  role: string;
  department: string;
  user: IPerson | null;
}

/** Active rows only. */
export async function getApproverRoles(props: IMgDigitalApprovalProps): Promise<IApproverRoleRow[]> {
  const dal = await SPCRUDOPS();
  const select: string[] = ['Id', 'ApproverRole', 'Username/Id', 'Username/Title', 'Username/EMail'];
  const expand: string[] = ['Username'];
  addColumn(select, expand, 'Department', LOOKUP_SHOWS.roleDepartment);

  const rows = await dal.getData(
    LIST_NAMES.approverRoles, select.join(','), expand.join(','), ACTIVE_FILTER, NO_ORDER, props
  );

  return rows.map((r): IApproverRoleRow => ({
    role: clean(r.ApproverRole),
    department: lookupText(r, 'Department', LOOKUP_SHOWS.roleDepartment),
    user: r.Username && r.Username.Id
      ? { id: r.Username.Id, name: clean(r.Username.Title), email: clean(r.Username.EMail) }
      : null
  }));
}

/* ------------------------------------------------------------------ */
/* Employees (UserMaster on the PARENT site)                           */
/* ------------------------------------------------------------------ */

/** Employee ID (UserMaster, matched on CompanyEmailId) of any user. '' if the user is not in UserMaster. */
export async function getEmployeeIdByEmail(email: string, props: IMgDigitalApprovalProps): Promise<string> {
  if (!email) {
    return '';
  }
  const dal = await SPCRUDOPS();
  const rows = await dal.getRootData(
    LIST_NAMES.userMaster, 'Id,EmployeeId,CompanyEmailId', '',
    "CompanyEmailId eq '" + escapeOData(email) + "'", NO_ORDER, props
  );
  return rows.length ? clean(rows[0].EmployeeId) : '';
}

export async function getUserMasterData(email: string, props: IMgDigitalApprovalProps): Promise<string> {
  if (!email) {
    return '';
  }
  const dal = await SPCRUDOPS();
  const rows = await dal.getRootData(
    LIST_NAMES.userMaster, 'Id,EmployeeId,CompanyEmailId,DepartmentCode/Id,DepartmentCode/Department', 'DepartmentCode',
    "CompanyEmailId eq '" + escapeOData(email) + "'", NO_ORDER, props
  );
  return rows.length ? rows[0] : '';
}

export async function getUserMaster1Data(email: string, props: IMgDigitalApprovalProps): Promise<string> {
  if (!email) {
    return '';
  }
  const dal = await SPCRUDOPS();
  const rows = await dal.getRootData(
    LIST_NAMES.userMaster1, 'Id,EmployeeId,CompanyEmailId,FunctionalArea', '',
    "CompanyEmailId eq '" + escapeOData(email) + "'", NO_ORDER, props
  );
  return rows.length ? rows[0] : '';
}

export async function getShiftACL(props: IMgDigitalApprovalProps): Promise<any[]> {
  const dal = await SPCRUDOPS();
  const rows = await dal.getData(
    LIST_NAMES.shiftacl, 'Id,Title,UserName/Id,UserName/Title,Username/EMail,Role,EmployeeID,Status', 'UserName',
    "EmployeeID ne null and Status eq 'Active'", NO_ORDER, props
  );
  return rows;
}

/** Employee ID of the logged-in user ('' if not found). */
export async function getEmployeeId(props: IMgDigitalApprovalProps): Promise<string> {
  return getEmployeeIdByEmail(props.userEmail, props);
}

export async function getEmployee(props: IMgDigitalApprovalProps): Promise<string> {
  return getUserMasterData(props.userEmail, props);
}

export async function getEmployee1(props: IMgDigitalApprovalProps): Promise<string> {
  return getUserMaster1Data(props.userEmail, props);
}
/** People-picker suggestions: employees whose name or email contains the text. */
export async function searchEmployees(query: string, props: IMgDigitalApprovalProps): Promise<IPerson[]> {
  const text = clean(query);
  if (text.length < 2) {
    return [];
  }
  const dal = await SPCRUDOPS();
  const q = escapeOData(text);
  const rows = await dal.getRootData(
    LIST_NAMES.userMaster, 'Id,Title,CompanyEmailId', '',
    "substringof('" + q + "',Title) or substringof('" + q + "',CompanyEmailId)", NO_ORDER, props
  );
  return rows
    .filter((r) => !!clean(r.CompanyEmailId))
    .slice(0, 10)
    .map((r): IPerson => ({ name: clean(r.Title), email: clean(r.CompanyEmailId) }));
}

/** Site user id of a person (adds the user to the site if needed). Needed to save person columns. */
export async function getSiteUserId(person: IPerson, props: IMgDigitalApprovalProps): Promise<number> {
  if (person.id) {
    return person.id;
  }
  const dal = await SPCRUDOPS();
  const user = await dal.ensureUser('i:0#.f|membership|' + person.email, props);
  if (!user || !user.Id) {
    throw new Error('Could not find the SharePoint user for ' + person.email + '.');
  }
  return user.Id;
}

export async function getUserMasterEmployeeByEmployeeId(employeeId: string, props: IMgDigitalApprovalProps): Promise<any | undefined> {
  const empId = clean(employeeId);
  if (!empId) return undefined;

  const dal = await SPCRUDOPS();
  const rows = await dal.getRootData(
    LIST_NAMES.userMaster,
    'Id,EmployeeId,CompanyEmailId,EmployeeStatus,Designation,DirectManagerCode,FullName/Title,FullName/EMail,DirectManagerName/Id,DirectManagerName/Title,DirectManagerName/EMail,DepartmentCode/Department',
    'FullName,DepartmentCode,DirectManagerName',
    "EmployeeId eq '" + escapeOData(empId) + "'",
    NO_ORDER,
    props
  );

  if (rows.length > 1) {
    throw new Error('Multiple UserMaster records found for Employee ID: ' + empId);
  }

  return rows.length === 1 ? rows[0] : undefined;
}

export async function getUserMasterEmployeeByEmail(email: string, props: IMgDigitalApprovalProps): Promise<any | undefined> {
  const userEmail = clean(email);
  if (!userEmail) return undefined;

  const dal = await SPCRUDOPS();
  const rows = await dal.getRootData(
    LIST_NAMES.userMaster,
    'Id,EmployeeId,CompanyEmailId,EmployeeStatus,Designation,DirectManagerCode,FullName/Title,FullName/EMail,DirectManagerName/Id,DirectManagerName/Title,DirectManagerName/EMail,DepartmentCode/Department',
    'FullName,DepartmentCode,DirectManagerName',
    "FullName/EMail eq '" + escapeOData(userEmail) + "'",
    NO_ORDER,
    props
  );

  if (rows.length > 1) {
    throw new Error('Multiple UserMaster records found for email: ' + userEmail);
  }

  return rows.length === 1 ? rows[0] : undefined;
}

export async function getCostCentersByDepartment(department: string, props: IMgDigitalApprovalProps): Promise<string[]> {
  const dept = clean(department);
  if (!dept) return [];

  const dal = await SPCRUDOPS();
  const rows = await dal.getRootData(
    'Costcenter',
    'Id,Title,Department/Department',
    'Department',
    "Department/Department eq '" + escapeOData(dept) + "'",
    NO_ORDER,
    props
  );

  return Array.from(
    new Set(
      (rows || [])
        .map((row: any) => clean(row.Title))
        .filter(Boolean)
      )
  );
}