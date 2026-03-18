import { LightningElement, api, track, wire } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { refreshApex } from '@salesforce/apex';
import getGeneratedDocuments from '@salesforce/apex/CLMDocumentGenerationController.getGeneratedDocuments';
import getAgreementDetails from '@salesforce/apex/CLMDocumentGenerationController.getAgreementDetails';
import generateAgreementDocument from '@salesforce/apex/CLMDocumentGenerationController.generateAgreementDocument';

export default class ClmDocumentViewer extends LightningElement {

    @api recordId;

    @track documents = [];
    @track isLoading = true;
    @track isGenerating = false;
    @track errorMessage = '';
    @track showPreviewModal = false;
    @track previewUrl = '';
    @track currentDocUrl = '';
    @track agreementType = '';

    _wiredDocs;
    _wiredAgreement;

    // -----------------------------------------------------------------------
    // Wire adapters
    // -----------------------------------------------------------------------

    @wire(getGeneratedDocuments, { agreementId: '$recordId' })
    wiredDocuments(result) {
        this._wiredDocs = result;
        this.isLoading = false;
        if (result.data) {
            this.documents = result.data.map(doc => ({
                ...doc,
                createdDate: new Date(doc.createdDate).toLocaleDateString('en-GB', {
                    day: '2-digit', month: 'short', year: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                })
            }));
            this.errorMessage = '';
        } else if (result.error) {
            this.errorMessage = 'Failed to load documents: ' + result.error.body.message;
        }
    }

    @wire(getAgreementDetails, { agreementId: '$recordId' })
    wiredAgreement({ data, error }) {
        if (data) {
            this.agreementType = data.Agreement_Type__c || 'Agreement';
        }
    }

    // -----------------------------------------------------------------------
    // Computed
    // -----------------------------------------------------------------------

    get hasDocuments() {
        return this.documents && this.documents.length > 0;
    }

    // -----------------------------------------------------------------------
    // Handlers
    // -----------------------------------------------------------------------

    async handleGenerate() {
        this.isGenerating = true;
        this.errorMessage = '';
        try {
            await generateAgreementDocument({ agreementId: this.recordId });
            await refreshApex(this._wiredDocs);
            this.dispatchEvent(new ShowToastEvent({
                title: 'Document Generated',
                message: 'PDF document has been created and attached to this record.',
                variant: 'success'
            }));
        } catch (error) {
            this.errorMessage = 'Generation failed: ' + (error.body?.message || error.message);
        } finally {
            this.isGenerating = false;
        }
    }

    handlePreview(event) {
        const docId = event.currentTarget.dataset.id;
        this.previewUrl = '/sfc/servlet.shepherd/version/renditionDownload?rendition=THUMB720BY480&versionId=' + docId;
        this.currentDocUrl = '/sfc/servlet.shepherd/version/download/' + docId;
        this.showPreviewModal = true;
    }

    handleDownload(event) {
        const url = event.currentTarget.dataset.url;
        window.open(url, '_blank');
    }

    handleDownloadCurrent() {
        window.open(this.currentDocUrl, '_blank');
    }

    closePreview() {
        this.showPreviewModal = false;
        this.previewUrl = '';
    }
}
