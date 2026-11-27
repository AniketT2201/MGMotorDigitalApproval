import * as React from 'react';
import '../styles/common.scss';
import '@fortawesome/fontawesome-free/css/all.min.css';
import { NAV_ITEMS, PageId } from '../utils/constants';
import MGStoreLogo from "../../assets/MG-Motor-Logo.png";
import { IMgDigitalApprovalProps } from '../IMgDigitalApprovalProps';

/* -------------------------------- sidebar ------------------------------- */

export interface ISidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  props?: IMgDigitalApprovalProps
}

export const Sidebar: React.FC<ISidebarProps> = (props) => {
  const acl = (props.props?.ACLData || []).find((x: any) =>
    x.UserName?.EMail?.toLowerCase() === props.props?.userEmail?.toLowerCase() &&
    String(x.EmployeeID || '') === String(props.props?.employeeId || '')
  );

  const isSysAdmin = ['SysAdmin'].includes(acl?.Title);
  const isAppAdmin = ['AppAdmin'].includes(acl?.Title);
  const isReader = acl?.Role?.toLowerCase() === 'reader';

  const allowedNav = NAV_ITEMS.filter(item => {
    if (item.id === 'dashboard') return isSysAdmin || isAppAdmin;
    if (item.id === 'create') return !!acl && !isReader;
    if(item.id === 'masters') return isSysAdmin;
    return true;
  });

  return (
    <aside className="sidebar">
      <div className="brand">
        <svg
          width="20"
          height="20"
          viewBox="0 0 100 100"
          style={{
            width: '40px',
            height: '40px',
            minWidth: '40px',
            minHeight: '40px',
            flexShrink: 0
          }}
        >
          <defs>
            <linearGradient id="mgGradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4095e6" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>

            <mask id="mgLogoMask">
              <image
                href={MGStoreLogo}
                width="100"
                height="100"
                preserveAspectRatio="xMidYMid meet"
                style={{ filter: 'brightness(0) invert(1)' }}
              />
            </mask>
          </defs>

          <rect
            width="100"
            height="100"
            fill="url(#mgGradient)"
            mask="url(#mgLogoMask)"
          />
        </svg>
        <span className="brand-full">JSW MGI</span>
        <span className="brand-short">JSW MGI</span>
        <small>Centralized Approval &amp; Note Management</small>
      </div>
    <div className="sidehead-user">
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '32px',
          height: '32px',
          minWidth: '32px',
          borderRadius: '50%',
          backgroundColor: '#4095e6',
          color: '#fff',
          flexShrink: 0,
          marginRight: '10px',
          boxSizing: 'border-box',
          marginLeft: '18px'
        }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ marginLeft: '10px', verticalAlign: "middle" , marginRight: '10px', display: 'block', flexShrink: 0 }}
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
        </svg>
      </span>
      {props.props?.userDisplayName}
    </div>

      <div className="nav">
        {allowedNav.map((item) => (
          <button
            key={item.id}
            className={item.id === props.activePage ? 'active' : ''}
            title={item.label}
            onClick={(): void => props.onNavigate(item.id)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">&nbsp; {item.label}</span>
          </button>
        ))}
      </div>
    </aside>
  );
};

/* ------------------------------- top header ------------------------------ */

export interface ITopBarProps {
  title: string;
}

/** Header shows the page heading only. */
export const TopBar: React.FC<ITopBarProps> = (props) => (
  <header className="top">
    <h1>{props.title}</h1>
  </header>
);
