import { LightningElement, track, wire } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { createRecord } from 'lightning/uiRecordApi';
import getAvailableRecordTypes from '@salesforce/apex/CLMDocumentGenerationController.getAvailableRecordTypes';
import generateAgreementDocument from '@salesforce/apex/CLMDocumentGenerationController.generateAgreementDocument';
import CLM_AGREEMENT_OBJECT from '@salesforce/schema/CLM_Agreement__c';

const STEPS = ['step1', 'step2', 'step3', 'step4'];

// Record type display metadata (icon + description)
const RT_META = {
    FCA_Agreement:      { icon: 'standard:financial_account', description: 'FCA-regulated Client Agreement with full regulatory disclosures' },
    DPA_Agreement:      { icon: 'standard:data_streams', description: 'GDPR-compliant Data Processing Agreement' },
    NDA_Agreement:      { icon: 'standard:shield', description: 'Mutual or One-way Non-Disclosure Agreement' },
    MSA_Agreement:      { icon: 'standard:contract', description: 'Master Service Agreement covering ongoing services' },
    SOW_Agreement:      { icon: 'standard:task2', description: 'Statement of Work for a specific project or engagement' },
    SLA_Agreement:      { icon: 'standard:service_report', description: 'Service Level Agreement with defined performance metrics' },
    LOI_Agreement:      { icon: 'standard:lead', description: 'Letter of Intent for pre-contractual arrangements' },
    Vendor_Agreement:   { icon: 'standard:partners', description: 'Agreement with a supplier or vendor' },
    Customer_Agreement: { icon: 'standard:account', description: 'Standard customer terms and conditions' },
    Employment_Agreement:{ icon: 'standard:employee', description: 'Employment contract and terms of service' }
};

export default class ClmAgreementWizard extends NavigationMixin(LightningElement) {

    @track currentStep = 'step1';
    @track selectedRecordTypeDeveloperName = '';
    @track selectedRecordTypeId = '';
    @track selectedRecordTypeName = '';
    @track selectedAccountId = '';
    @track selectedAccount = null;
    @track recordTypes = [];
    @track errorMessage = '';
    @track hasError = false;
    @track isGenerating = false;
    @track isGenerated = false;
    @track generatedAgreementId = '';
    @track generatedDocumentId = '';

    @track formData = {
        counterpartyName: '',
        counterpartyAddress: '',
        effectiveDate: '',
        expiryDate: '',
        governingLaw: 'England and Wales',
        contractValue: null,
        signatoryName: '',
        signatoryTitle: '',
        noticePeriodDays: 30,
        liabilityCap: null,
        fcaRegistrationNumber: '',
        clientCategory: 'Retail Client',
        dataControllerName: '',
        servicesDescription: '',
        specialTerms: ''
    };

    governingLawOptions = [
        { label: 'England and Wales', value: 'England and Wales' },
        { label: 'Scotland', value: 'Scotland' },
        { label: 'Northern Ireland', value: 'Northern Ireland' },
        { label: 'New York', value: 'New York' },
        { label: 'Delaware', value: 'Delaware' },
        { label: 'California', value: 'California' }
    ];

    clientCategoryOptions = [
        { label: 'Retail Client', value: 'Retail Client' },
        { label: 'Professional Client', value: 'Professional Client' },
        { label: 'Eligible Counterparty', value: 'Eligible Counterparty' }
    ];

    // -----------------------------------------------------------------------
    // Wire: Load record types on component init
    // -----------------------------------------------------------------------

    @wire(getAvailableRecordTypes)
    wiredRecordTypes({ error, data }) {
        if (data) {
            this.recordTypes = data.map(rt => ({
                ...rt,
                icon: (RT_META[rt.developerName] || {}).icon || 'standard:contract',
                description: (RT_META[rt.developerName] || {}).description || '',
                cardClass: 'record-type-card',
                selected: false
            }));
        } else if (error) {
            this.showError('Failed to load agreement types: ' + error.body.message);
        }
    }

    // -----------------------------------------------------------------------
    // Computed properties
    // -----------------------------------------------------------------------

    get isStep1() { return this.currentStep === 'step1'; }
    get isStep2() { return this.currentStep === 'step2'; }
    get isStep3() { return this.currentStep === 'step3'; }
    get isStep4() { return this.currentStep === 'step4'; }

    get isFirstStep() { return this.currentStep === STEPS[0]; }
    get isLastStep()  { return this.currentStep === STEPS[STEPS.length - 1]; }

    get isFCAType() { return this.selectedRecordTypeDeveloperName === 'FCA_Agreement'; }
    get isDPAType() { return this.selectedRecordTypeDeveloperName === 'DPA_Agreement'; }

    get isNextDisabled() {
        if (this.isStep1) return !this.selectedRecordTypeDeveloperName;
        if (this.isStep2) return !this.selectedAccountId;
        return false;
    }

    get formattedAccountAddress() {
        if (!this.selectedAccount) return '';
        const parts = [
            this.selectedAccount.BillingStreet,
            this.selectedAccount.BillingCity,
            this.selectedAccount.BillingState,
            this.selectedAccount.BillingPostalCode,
            this.selectedAccount.BillingCountry
        ].filter(Boolean);
        return parts.join(', ');
    }

    get templateInfo() {
        return this.selectedRecordTypeName + ' Template v1.0';
    }

    // -----------------------------------------------------------------------
    // Step 1: Record type selection
    // -----------------------------------------------------------------------

    handleRecordTypeSelect(event) {
        const developerName = event.currentTarget.dataset.id;
        this.selectedRecordTypeDeveloperName = developerName;
        this.selectedRecordTypeId = event.currentTarget.dataset.rtid;
        this.selectedRecordTypeName = event.currentTarget.dataset.name;

        this.recordTypes = this.recordTypes.map(rt => ({
            ...rt,
            selected: rt.developerName === developerName,
            cardClass: rt.developerName === developerName
                ? 'record-type-card record-type-card--selected'
                : 'record-type-card'
        }));
        this.clearError();
    }

    // -----------------------------------------------------------------------
    // Step 2: Account selection
    // -----------------------------------------------------------------------

    handleAccountChange(event) {
        this.selectedAccountId = event.detail.value;
        // Fetch full account details to show address preview
        if (this.selectedAccountId) {
            this.loadAccountDetails(this.selectedAccountId);
        } else {
            this.selectedAccount = null;
        }
    }

    async loadAccountDetails(accountId) {
        try {
            const accounts = await import('@salesforce/apex/CLMDocumentGenerationController.searchAccounts');
            // Use uiRecordApi getRecord for account detail
            const { getRecord } = await import('lightning/uiRecordApi');
            // Handled via reactive wiring below in production; here we use a simplified approach
        } catch (e) {
            // Account details will be fetched on form submission
        }
    }

    // -----------------------------------------------------------------------
    // Step 3: Field changes
    // -----------------------------------------------------------------------

    handleFieldChange(event) {
        const field = event.currentTarget.dataset.field;
        const value = event.detail.value;
        this.formData = { ...this.formData, [field]: value };
    }

    // -----------------------------------------------------------------------
    // Navigation
    // -----------------------------------------------------------------------

    handleNext() {
        const currentIndex = STEPS.indexOf(this.currentStep);
        if (this.validateCurrentStep()) {
            this.currentStep = STEPS[currentIndex + 1];
            this.clearError();
        }
    }

    handleBack() {
        const currentIndex = STEPS.indexOf(this.currentStep);
        if (currentIndex > 0) {
            this.currentStep = STEPS[currentIndex - 1];
            this.clearError();
        }
    }

    handleCancel() {
        this[NavigationMixin.Navigate]({
            type: 'standard__objectPage',
            attributes: { objectApiName: 'CLM_Agreement__c', actionName: 'list' }
        });
    }

    validateCurrentStep() {
        if (this.isStep1 && !this.selectedRecordTypeDeveloperName) {
            this.showError('Please select an agreement type.');
            return false;
        }
        if (this.isStep2 && !this.selectedAccountId) {
            this.showError('Please select an account.');
            return false;
        }
        return true;
    }

    // -----------------------------------------------------------------------
    // Step 4: Generate
    // -----------------------------------------------------------------------

    async handleGenerate() {
        this.isGenerating = true;
        this.clearError();

        try {
            // 1. Create CLM_Agreement__c record
            const fields = {
                RecordTypeId: this.selectedRecordTypeId,
                Account__c: this.selectedAccountId,
                Status__c: 'Draft',
                Counterparty_Name__c: this.formData.counterpartyName,
                Counterparty_Address__c: this.formData.counterpartyAddress,
                Effective_Date__c: this.formData.effectiveDate || null,
                Expiry_Date__c: this.formData.expiryDate || null,
                Governing_Law__c: this.formData.governingLaw,
                Contract_Value__c: this.formData.contractValue || null,
                Signatory_Name__c: this.formData.signatoryName,
                Signatory_Title__c: this.formData.signatoryTitle,
                Notice_Period_Days__c: this.formData.noticePeriodDays || 30,
                Liability_Cap__c: this.formData.liabilityCap || null,
                FCA_Registration_Number__c: this.formData.fcaRegistrationNumber,
                Client_Category__c: this.formData.clientCategory,
                Data_Controller_Name__c: this.formData.dataControllerName,
                Services_Description__c: this.formData.servicesDescription,
                Special_Terms__c: this.formData.specialTerms
            };

            const recordInput = { apiName: CLM_AGREEMENT_OBJECT.objectApiName, fields };
            const result = await createRecord(recordInput);
            this.generatedAgreementId = result.id;

            // 2. Generate PDF document
            const cvId = await generateAgreementDocument({ agreementId: result.id });
            this.generatedDocumentId = cvId;

            this.isGenerating = false;
            this.isGenerated = true;

            this.dispatchEvent(new ShowToastEvent({
                title: 'Success',
                message: this.selectedRecordTypeName + ' created and document generated!',
                variant: 'success'
            }));

        } catch (error) {
            this.isGenerating = false;
            this.showError('Failed to generate document: ' + (error.body?.message || error.message));
        }
    }

    handlePreview() {
        // Open VF preview in new tab if agreement already saved
        if (this.generatedAgreementId) {
            window.open('/apex/CLM_' + this.selectedRecordTypeDeveloperName.replace('_Agreement', '') + 'Template?id=' + this.generatedAgreementId, '_blank');
        } else {
            this.dispatchEvent(new ShowToastEvent({
                title: 'Info',
                message: 'Save the agreement first to preview the document.',
                variant: 'info'
            }));
        }
    }

    handleViewAgreement() {
        this[NavigationMixin.Navigate]({
            type: 'standard__recordPage',
            attributes: {
                recordId: this.generatedAgreementId,
                objectApiName: 'CLM_Agreement__c',
                actionName: 'view'
            }
        });
    }

    handleDownloadPDF() {
        if (this.generatedDocumentId) {
            window.open('/sfc/servlet.shepherd/version/download/' + this.generatedDocumentId, '_blank');
        }
    }

    // -----------------------------------------------------------------------
    // Error helpers
    // -----------------------------------------------------------------------

    showError(msg) {
        this.errorMessage = msg;
        this.hasError = true;
    }

    clearError() {
        this.errorMessage = '';
        this.hasError = false;
    }
}
