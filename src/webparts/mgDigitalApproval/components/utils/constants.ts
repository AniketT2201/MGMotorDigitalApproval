/* ================================================================== */
/* Types used by the screens and the services                          */
/* ================================================================== */

import { IMgDigitalApprovalProps } from "../IMgDigitalApprovalProps";
import SPCRUDOPS from "../Services/DAL/SPCRUDOPS";
import { clean } from "./helpers";

export type PageId = 'dashboard' | 'requests' | 'approvalinbox' | 'create' | 'search' | 'masters' | 'newmasters' | 'requestMaster' | 'approvalMatrixMaster';
export type RequestStatus = 'Draft' | 'Pending' | 'Approved' | 'Rejected' | 'Rework' | 'Withdrawn';

/** A person. `id` = SharePoint site user id, `empId` = Employee ID from UserMaster. */
export interface IPerson {
  id?: number;
  name: string;
  email: string;
  empId?: string;
}

/**
 * One step of the saved approval route (stored as JSON in the request's ApprovalMatrix column).
 * STAGE NUMBER = position in the route:
 *   route[0] = Initiator (Stage 0), route[1] = Level1 (Stage 1), route[2] = Level2 (Stage 2) ...
 */

export interface IBuildRouteResult {
  wfType: string;
  route: IRouteStep[];
}
export interface IRouteStep {
  /** Approver role, e.g. "HODs / Directors". */
  name: string;
  /** Pending | Approved | Rejected | Rework */
  status: string;
  action: string;
  /** The one person assigned to this step. */
  user: IPerson;
  actedBy?: string;
  actedAt?: string;
}

/** A file attached to the SharePoint list item. */
export interface IAttachment {
  /** Name shown to the user (prefix removed). */
  name: string;
  /** Real file name in SharePoint (with prefix). */
  fileName: string;
  serverUrl: string;
  url: string;
}

/** One row of SHIFT_RequestHistory. */
export interface IHistoryEvent {
  id: number;
  title: string;
  stepNo: number;
  actionType: string; // Approval | Comment | Audit
  action: string;
  actionTakenBy: string;
  comment: string;
  previousStatus: string;
  newStatus: string;
  /** SharePoint Created date. */
  at: string;
}

/** A request as the screens use it (one SharePoint list item). */
export interface IRequest {
  /** "<listName>|<itemId>" – unique on screen (item ids repeat across lists). */
  key: string;
  itemId: number;
  /** Source SharePoint list. listName + itemId identify the request. */
  listName: string;
  /** Business Request ID, e.g. "2026/Marketing/00007". Empty for a draft. */
  id: string;
  type: string;
  dept: string;
  functions: string;
  status: RequestStatus;
  wfType: string;
  /** Initiator employee id + name. */
  empId: string;
  empName: string;
  financial: number;
  budget: string;
  impact: string;
  costCenter: string;
  businessArea: string;
  segment: string;
  budgetHead: string;
  // budgetHeadId: number;
  // budgetHeadEmail: string;
  /** BudgetType column = the selected Condition. */
  requestBudgetType: string;
  subType: string;
  background: string;
  proposal: string;
  created: string;
  updated: string;
  initiatorId: number;
  /** Current stage = index in `route` (0 = initiator). */
  stage: number;
  nextApprover: IPerson | null;
  route: IRouteStep[];
  initiatorCoreFile: IAttachment | null;
  financeControllerCoreFile: IAttachment | null;
  supportingFiles: IAttachment[];
}

/** Values typed on the request form (all text, converted when saved). */
export interface IFormValues {
  empId: string;
  empName: string;
  department: string;
  functions: string;
  requestType: string;
  requestBudgetType: string;
  subType: string;
  costCenter: string;
  businessArea: string;
  budget: string;
  financial: string;
  impact: string;
  segment: string;
  budgetHead: string;
  background: string;
  proposal: string;
}

/** One row of Request Master. */
export interface IRequestMasterRow {
  id?: number;
  requestType: string;
  subType: string;
  condition: string;
  status?: string;
}

/** One row of DOA Master. */
export interface IDOAMasterRow {
  department: string;
  condition: string;
  /** Populated Level1–Level7 role names, preserving their order. */
  levels: string[];
}

/** One row of Approval Matrix = one complete route. */
export interface IMatrixRow {
  requestType: string;
  condition: string;
  wfType: string;
  department: string;
  /** Role names of Level1..Level16 (empty levels removed). */
  levels: string[];
}

/*
 * Append this section to Services/BAL/MasterBAL.ts.
 * Merge the imports below with the imports already present in MasterBAL.ts;
 * do not add duplicate import statements.
 */

export interface IApprovalMatrixRecord {
  id: number;
  requestTypeId: number;
  requestType: string;
  conditionId: number;
  condition: string;
  wfType: string;
  departmentId: number;
  department: string;
  /** Fixed positions: index 0 is Level1 and index 15 is Level16. */
  levels: string[];
}

export interface IDepartmentMasterLookupOption {
  id: number;
  department: string;
  status: string;
}

export interface IApprovalMatrixSaveData {
  requestTypeId: number;
  conditionId: number | null;
  departmentId: number;
  wfType: string;
  levels: string[];
}

/* ================================================================== */
/* Fixed values                                                        */
/* ================================================================== */

export const NAV_ITEMS: { id: PageId; icon: string; label: string }[] = [
  { id: 'dashboard', icon: '▦', label: 'Admin Dashboard' },
  { id: 'requests', icon: '▤', label: 'My Requests' },
  { id: 'approvalinbox', icon: '✓', label: 'Approval Inbox' },
  { id: 'create', icon: '＋', label: 'New Request' },
  // { id: 'search', icon: '⌕', label: 'Search & History' },
  // { id: 'masters', icon: '⚙', label: 'Masters' },
  { id: 'masters', icon: '⚙', label: 'Masters' }
];

export const STATUS_OPTIONS: RequestStatus[] = ['Draft', 'Pending', 'Approved', 'Rejected', 'Rework', 'Withdrawn'];
/** Choice values of the Segment / BudgetAvailability columns. */
export const SEGMENTS: string[] = ['MG', 'MG Select', 'Both'];
export const BUDGET_AVAILABILITY: string[] = ['Yes', 'No'];
export const BUSINESS_AREAS: string[] = ['CEM : Vehicle', 'PDC : Parts & Accessories', 'Plant Requests'];
/** Rows per page in the request tables. */
export const PAGE_SIZE = 10;

/** Name of the first (Stage 0) step of every route. */
export const INITIATOR_ROLE = 'Initiator / Proposer';
/** Only the Flexible workflow (Approval Matrix) is built. */
export const WF_FLEXIBLE = 'Flexible';
export const WF_DOA = 'DOA';
export const WF_STANDARD = 'Standard';
/** Value of the Status choice column that means "in use" (Request / Department / Approver Role Master). */
export const ACTIVE_STATUS = 'Active';

/* ------------------------------------------------------------------ */
/* SharePoint configuration – change list names / lookup settings HERE */
/* ------------------------------------------------------------------ */

/** Master + history lists. UserMaster is on the PARENT site; everything else is on the app's site. */
export const LIST_NAMES = {
  requestMaster: 'RequestMaster',
  departments: 'DepartmentMaster',
  approverRoles: 'ApproverRoleMaster',
  approvalMatrix: 'ApprovalMatrix',
  doaMaster: 'DOAMaster',
  requestNumberCounter: 'MGShiftRequestCounter',
  history: 'RequestHistory', // list title as shown in SharePoint
  userMaster: 'UserMaster',
  userMaster1: 'UserMaster1',
  department: 'Departments', // root level list on the parent site (used for standard workflow)
  shiftacl: 'ShiftACL',
  leadershipApprovers: 'LeadershipApprovers'
};

/**
 * Columns that are LOOKUPS in your lists: the value is the column the lookup shows.
 * Use '' when the column is plain text in your list.
 */
export const LOOKUP_SHOWS = {
  matrixRequestType: 'RequestType',
  matrixCondition: 'Condition',
  matrixDepartment: 'Department',
  roleDepartment: 'Department',

  doaDepartment: 'Department',
  doaCondition: 'Condition'
};

/** One SharePoint list per request type. Add a type here when its list is ready. */
export const REQUEST_LISTS: { [requestType: string]: string } = {
  'Monthly Scheme Bulletin': 'MonthlySchemeBulletin',
  'Adhoc Schemes': 'AdhocSchemes',
  'Additional Budget Requirement for Calendar Year [Costs]': 'AdditionalBudgetRequirementforCalendarYear[Costs]',
  'Changes in Existing Schemes : Corporate/Loyalty/Referral': 'ChangesinExistingSchemes:Corporate/Loyalty/Referral',
  'Dealer Incentive Deviation Approvals': 'DealerIncentiveDeviationApprovals',
  'New Vehicle Product Pricing': 'NewVehicleProductPricing',
  'Vehicle Price Change Approval': 'VehiclePriceChangeApproval',
  'PDC Part Price Change Approval': 'PDCPartPriceChangeApproval',
  'Credit Billing Approvals': 'CreditBillingApprovals',
  'Export Vehicle Pricing Approval': 'ExportVehiclePricingApproval',
  'PDC Air Freight Approval': 'PDCAirFreightApproval',
  'CEM Budget Transfer Approvals': 'CEMBudgetTransferApprovals',
  'Warranty Campaign Approvals': 'WarrantyCampaignApprovals',
  'Dealer Scheme Payout Approvals': 'DealerSchemePayoutApprovals',
  'Auction Car Approvals for Bidding / Auction Sales': 'AuctionCarApprovalsforBidding/AuctionSales'
};
