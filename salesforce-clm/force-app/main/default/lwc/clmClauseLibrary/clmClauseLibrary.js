import { LightningElement, track } from 'lwc';
import getClauses from '@salesforce/apex/DocumentClauseController.getClauses';
import searchClauses from '@salesforce/apex/DocumentClauseController.searchClauses';
import getClauseWithFallbacks from '@salesforce/apex/DocumentClauseController.getClauseWithFallbacks';

const CATEGORY_OPTIONS = [
    { label: 'All Categories', value: '' },
    { label: 'Liability', value: 'Liability' },
    { label: 'Termination', value: 'Termination' },
    { label: 'Confidentiality', value: 'Confidentiality' },
    { label: 'Payment', value: 'Payment' },
    { label: 'Governing Law', value: 'Governing Law' },
    { label: 'Indemnification', value: 'Indemnification' },
    { label: 'Other', value: 'Other' },
];

const SEVERITY_CLASS_MAP = {
    critical: 'slds-theme_error',
    major: 'slds-theme_warning',
    minor: 'slds-theme_success',
};

export default class ClmClauseLibrary extends LightningElement {
    @track clauses = [];
    @track isLoading = false;
    @track selectedCategory = '';
    @track searchTerm = '';
    @track showModal = false;
    @track selectedClause = {};
    @track fallbacks = [];

    searchDebounce = null;
    categoryOptions = CATEGORY_OPTIONS;

    connectedCallback() {
        this.loadClauses();
    }

    get hasClauses() {
        return this.clauses.length > 0;
    }

    async loadClauses() {
        this.isLoading = true;
        try {
            const raw = await getClauses({ category: this.selectedCategory, recordType: '' });
            this.clauses = this.enrichClauses(raw);
        } catch (e) {
            console.error('Error loading clauses', e);
        } finally {
            this.isLoading = false;
        }
    }

    enrichClauses(raw) {
        return raw.map(c => ({
            ...c,
            severityClass: SEVERITY_CLASS_MAP[c.Severity__c] || '',
            // Truncate clause text for preview
            Clause_Text__c: c.Clause_Text__c
                ? c.Clause_Text__c.substring(0, 120) + (c.Clause_Text__c.length > 120 ? '...' : '')
                : '',
        }));
    }

    handleCategoryChange(evt) {
        this.selectedCategory = evt.detail.value;
        this.loadClauses();
    }

    handleSearchChange(evt) {
        this.searchTerm = evt.detail.value;
        clearTimeout(this.searchDebounce);
        this.searchDebounce = setTimeout(() => {
            this.runSearch();
        }, 300);
    }

    async runSearch() {
        if (this.searchTerm.trim().length < 2) {
            this.loadClauses();
            return;
        }
        this.isLoading = true;
        try {
            const raw = await searchClauses({ searchTerm: this.searchTerm });
            this.clauses = this.enrichClauses(raw);
        } catch (e) {
            console.error('Error searching clauses', e);
        } finally {
            this.isLoading = false;
        }
    }

    async handleViewClause(evt) {
        const id = evt.target.dataset.id;
        this.isLoading = true;
        try {
            const data = await getClauseWithFallbacks({ clauseId: id });
            this.selectedClause = data.primary;
            this.fallbacks = data.fallbacks || [];
            this.showModal = true;
        } catch (e) {
            console.error('Error loading clause detail', e);
        } finally {
            this.isLoading = false;
        }
    }

    handleCloseModal() {
        this.showModal = false;
        this.selectedClause = {};
        this.fallbacks = [];
    }
}
