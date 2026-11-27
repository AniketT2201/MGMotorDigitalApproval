
import * as React from 'react';
import { IMgDigitalApprovalProps } from '../IMgDigitalApprovalProps';
import { PageId } from '../utils/constants';

interface IBackendListsProps {
  appProps: IMgDigitalApprovalProps;
  onOpenPage: (page: PageId) => void;
}

interface IBackendList {
  title: string;
  url?: string;
  page?: PageId;
}

export const NewMasters: React.FC<IBackendListsProps> = ({ appProps, onOpenPage }) => {

  const siteUrl = appProps.currentSPContext.pageContext.site.absoluteUrl;
  const webUrl = appProps.currentSPContext.pageContext.web.absoluteUrl;

  const backendLists: IBackendList[] = [
    {
      title: 'Approval Matrix Master',
      page: 'approvalMatrixMaster'
    },
    {
      title: 'Approver Role Master',
      url: `${webUrl}/Lists/ApproverRoleMaster/AllItems.aspx`
    },
    {
      title: 'Request Master',
      page: 'requestMaster'
    },
    {
      title: 'SHIFT ACL',
      url: `${webUrl}/Lists/ShiftACL/AllItems.aspx`
    },
    {
      title: 'Site Content',
      url: `${webUrl}/_layouts/15/viewlsts.aspx?view=14`
    }
  ];

  return (
    <section className="page page-masters">
      <div className="panel">
        <h2>Backend Lists</h2>
        <p className="small muted">
          Access and manage backend SharePoint lists.
        </p>

        <div className="grid2">
          {backendLists.map((item) => (
            <a
              key={item.title}
              href={item.url || '#'}
              target={item.page ? undefined : '_blank'}
              rel="noopener noreferrer"
              className="card backend-list-card"
              onClick={(e) => {
                if (item.page) {
                  e.preventDefault();
                  onOpenPage(item.page);
                }
              }}
            >
              <div className="backend-list-header">
                <b>{item.title}</b>
                <span>↗</span>
              </div>
              <div className="small muted">
                Open SharePoint list
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};
