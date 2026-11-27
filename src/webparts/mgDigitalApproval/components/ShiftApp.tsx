/**
 * ShiftApp – only decides which page is shown. No data, no workflow logic.
 *   Screens ............ dashboard/ (lists), forms/RequestForm.tsx, request/RequestDetails.tsx, masters/
 *   Button logic ....... Services/BAL/ApprovalBAL.ts  (one function per button)
 *   Reading / saving ... Services/BAL/RequestBAL.ts, MasterBAL.ts
 *   PnPjs .............. Services/DAL/SPCRUDOPS.ts
 *   Messages ........... utils/messages.ts (message boxes + console)
 */
import * as React from 'react';
import { Sidebar, TopBar } from './layout/Sidebar';
import { ApprovalInbox } from './dashboard/ApprovalInbox';
import { Dashboard } from './dashboard/Dashboard';
import { MyRequests } from './dashboard/MyRequests';
import { SearchHistory } from './dashboard/SearchHistory';
import { RequestForm } from './forms/RequestForm';
import { Masters } from './masters/Masters';
import { NewMasters } from './masters/NewMasters';
import { IMgDigitalApprovalProps } from './IMgDigitalApprovalProps';
import { IRequest, NAV_ITEMS, PageId } from './utils/constants';
import { RequestMaster } from './masters/RequestMaster';
import { ApprovalMatrix } from './masters/ApprovalMatrix';


const getPageFromUrl = (props: IMgDigitalApprovalProps): PageId => {
  const requestedPage = new URLSearchParams(window.location.search).get('shiftPage');

  const acl = (props.ACLData || []).find((x: any) =>
    x.UserName?.EMail?.toLowerCase() === props.userEmail?.toLowerCase() &&
    String(x.EmployeeID || '') === String(props.employeeId || '')
  );

  const isSysAdmin = ['SysAdmin'].includes(acl?.Title);
  const isAppAdmin = ['AppAdmin'].includes(acl?.Title);
  const isReader = acl?.Role?.toLowerCase() === 'reader';

  if (!NAV_ITEMS.some(item => item.id === requestedPage)) {
    return 'requests';
  }

  if (requestedPage === 'dashboard' && !isSysAdmin || !isAppAdmin) {
    return 'requests';
  }

  if (requestedPage === 'requests' && (!acl || isReader)) {
    return 'requests';
  }

  return requestedPage as PageId;
};

const updatePageUrl = (page: PageId): void => {
  const url = new URL(window.location.href);
  url.searchParams.set('shiftPage', page);
  window.history.pushState(
    { ...window.history.state, shiftPage: page },
    '',
    url.toString()
  );
};

const QueryParamWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  React.useEffect(() => {
    const url = new URL(window.location.href);

    if (!url.searchParams.has('env')) {
      url.searchParams.set('env', 'WebViewList');

      const cleanHash = url.hash.replace(/[?&]env=WebViewList/g, '');
      url.hash = cleanHash;

      window.history.replaceState(
        window.history.state,
        '',
        url.toString()
      );
    }
  }, []);

  return <>{children}</>;
};
export const ShiftApp: React.FC<IMgDigitalApprovalProps> = (props) => {
  const [page, setPage] = React.useState<PageId>('requests');
  /** Draft / rework request opened in the form (none = new request). */
  const [editing, setEditing] = React.useState<IRequest | undefined>(undefined);

  const aclLoaded = !!props.employeeId && !!props.ACLData;
  const acl = (props.ACLData || []).find((x: any) =>
    x.UserName?.EMail?.toLowerCase() === props.userEmail?.toLowerCase() &&
    String(x.EmployeeID || '') === String(props.employeeId || '')
  );

  const isSysAdmin = ['SysAdmin'].includes(acl?.Title);
  const isAppAdmin = ['AppAdmin'].includes(acl?.Title);
  const isReader = acl?.Role?.toLowerCase() === 'reader';

  const canAccessPage = (requestedPage: PageId): boolean => {
    if (requestedPage === 'dashboard') return isSysAdmin || isAppAdmin;
    // if (requestedPage === 'requests') return !!acl && !isReader;
    if (requestedPage === 'create') return !!acl && !isReader;
    if (requestedPage === 'masters') return isSysAdmin;

    return !!acl;
  };

  const navigate = (next: PageId): void => {
    if (!aclLoaded || !canAccessPage(next)) return;
    if (next === page) return;
    updatePageUrl(next);
    setPage(next);
  };

  React.useEffect(() => {
    if (!aclLoaded) return;
    if (!canAccessPage(page)) {
      const defaultPage: PageId = 'requests';
      updatePageUrl(defaultPage);
      setPage(defaultPage);
      setEditing(undefined);
    }
  }, [page, aclLoaded, props.ACLData]);

  const go = (next: PageId): void => {
    setEditing(undefined);
    navigate(next);
  };
  const edit = (request: IRequest): void => {
    setEditing(request);
    navigate('create');
  };

  const title = NAV_ITEMS.find(n => n.id === page)?.label || 'Approval Inbox';

  React.useEffect(() => {
    if (!aclLoaded) return;
    const handlePopState = (): void => {
      setEditing(undefined);
      setPage(getPageFromUrl(props));
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [aclLoaded, props.ACLData, props.employeeId, props.userEmail]);

  return (
    <QueryParamWrapper>
      <div className="shift-root">
        <div className="app">
          <Sidebar activePage={page} onNavigate={go} props={props}/>
          <main className="main">
            <TopBar title={title} />
            <div className="content">
              {page === 'dashboard' && <Dashboard appProps={props} onEditRequest={edit} onNewRequest={(): void => go('create')} />}
              {page === 'requests' && <MyRequests appProps={props} onNewRequest={(): void => go('create')} onEditRequest={edit} />}
              {page === 'approvalinbox' && <ApprovalInbox appProps={props} onEditRequest={edit} />}
              {page === 'search' && <SearchHistory appProps={props} onEditRequest={edit} />}
              {page === 'create' && (
                <RequestForm
                  key={editing ? editing.key : 'new'}
                  appProps={props}
                  request={editing}
                  onDone={(): void => go('requests')}
                  onCancel={(): void => go(editing ? 'requests' : 'dashboard')}
                />
              )}
              {page === 'newmasters' && <Masters appProps={props} />}
              {page === 'masters' && <NewMasters 
                appProps={props} 
                onOpenPage={(page) => {
                  setPage(page)
                  // const url = new URL(window.location.href);
                  // url.searchParams.set('shiftPage', page);
                  // window.history.replaceState({}, '', url.toString());
                }}
              />}
              {page === 'requestMaster' && <RequestMaster appProps={props} />}
              {page === 'approvalMatrixMaster' && <ApprovalMatrix appProps={props} />}
            </div>
          </main>
        </div>
      </div>
    </QueryParamWrapper>
  );
};
