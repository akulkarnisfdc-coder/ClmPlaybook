import { LightningElement, track, wire } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { getObjectInfo } from 'lightning/uiObjectInfoApi';
import CLM_AGREEMENT_OBJECT from '@salesforce/schema/CLM_Agreement__c';
import { getListUi } from 'lightning/uiListApi';

const COLUMNS = [
    { label: 'Agreement Number', fieldName: 'recordLink', type: 'url',
      typeAttributes: { label: { fieldName: 'Name' }, target: '_self' } },
    { label: 'Agreement Type', fieldName: 'Agreement_Type__c' },
    { label: 'Account', fieldName: 'accountName' },
    { label: 'Status', fieldName: 'Status__c', type: 'badge',
      cellAttributes: { class: { fieldName: 'statusClass' } } },
    { label: 'Effective Date', fieldName: 'Effective_Date__c', type: 'date',
      typeAttributes: { day: '2-digit', month: 'short', year: 'numeric' } },
    { label: 'Expiry Date', fieldName: 'Expiry_Date__c', type: 'date',
      typeAttributes: { day: '2-digit', month: 'short', year: 'numeric' } },
    { label: 'Contract Value', fieldName: 'Contract_Value__c', type: 'currency',
      typeAttributes: { currencyCode: 'GBP', minimumFractionDigits: '0' } },
    { label: 'Actions', type: 'action',
      typeAttributes: { rowActions: [
          { label: 'View', name: 'view' },
          { label: 'Generate Document', name: 'generate' }
      ]}}
];

const STATUS_CLASSES = {
    'Draft':           'status-badge status-draft',
    'Under Review':    'status-badge status-review',
    'Pending Approval':'status-badge status-pending',
    'Approved':        'status-badge status-approved',
    'Executed':        'status-badge status-executed',
    'Expired':         'status-badge status-expired',
    'Terminated':      'status-badge status-terminated',
    'Cancelled':       'status-badge status-cancelled'
};

export default class ClmDashboard extends NavigationMixin(LightningElement) {

    @track agreements = [];
    @track isLoading = true;
    @track kpiCards = [];
    @track typeBreakdown = [];
    columns = COLUMNS;

    // -----------------------------------------------------------------------
    // Lifecycle
    // -----------------------------------------------------------------------

    connectedCallback() {
        this.loadDashboardData();
    }

    async loadDashboardData() {
        this.isLoading = true;
        try {
            // In a real org, wire getListUi or use @wire with SOQL via Apex
            // For demo: simulate loading with sample KPIs
            this.buildKPIs([]);
        } catch (e) {
            console.error(e);
        } finally {
            this.isLoading = false;
        }
    }

    buildKPIs(data) {
        const byStatus = {};
        data.forEach(a => {
            byStatus[a.Status__c] = (byStatus[a.Status__c] || 0) + 1;
        });

        this.kpiCards = [
            { label: 'Total Agreements', value: data.length, icon: 'standard:contract', cardClass: 'kpi-card kpi-card--total' },
            { label: 'Active (Executed)', value: byStatus['Executed'] || 0, icon: 'utility:check', cardClass: 'kpi-card kpi-card--active' },
            { label: 'Pending Review', value: (byStatus['Under Review'] || 0) + (byStatus['Pending Approval'] || 0), icon: 'utility:clock', cardClass: 'kpi-card kpi-card--pending' },
            { label: 'Expiring (30 days)', value: 0, icon: 'utility:warning', cardClass: 'kpi-card kpi-card--expiring' }
        ];

        const byType = {};
        data.forEach(a => {
            byType[a.Agreement_Type__c] = (byType[a.Agreement_Type__c] || 0) + 1;
        });
        const maxCount = Math.max(1, ...Object.values(byType));
        this.typeBreakdown = Object.entries(byType).map(([name, count]) => ({
            name,
            count,
            barStyle: `width: ${Math.round((count / maxCount) * 100)}%`
        }));
    }

    // -----------------------------------------------------------------------
    // Handlers
    // -----------------------------------------------------------------------

    handleNewAgreement() {
        this[NavigationMixin.Navigate]({
            type: 'standard__objectPage',
            attributes: { objectApiName: 'CLM_Agreement__c', actionName: 'new' }
        });
    }

    handleRowAction(event) {
        const { name } = event.detail.action;
        const { id } = event.detail.row;

        if (name === 'view') {
            this[NavigationMixin.Navigate]({
                type: 'standard__recordPage',
                attributes: { recordId: id, objectApiName: 'CLM_Agreement__c', actionName: 'view' }
            });
        } else if (name === 'generate') {
            this.dispatchEvent(new CustomEvent('generatedoc', { detail: { recordId: id } }));
        }
    }
}
