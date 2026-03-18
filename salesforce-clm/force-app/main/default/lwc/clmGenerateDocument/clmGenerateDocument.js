import { LightningElement, api, wire, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { CloseActionScreenEvent } from 'lightning/actions';
import { refreshApex } from '@salesforce/apex';
import generateAgreementDocument from '@salesforce/apex/CLMDocumentGenerationController.generateAgreementDocument';
import getAgreementDetails from '@salesforce/apex/CLMDocumentGenerationController.getAgreementDetails';

export default class ClmGenerateDocument extends LightningElement {

    @api recordId;
    @track isGenerating = false;
    @track isGenerated = false;
    @track errorMessage = '';
    @track agreementType = 'Agreement';
    @track downloadUrl = '';

    @wire(getAgreementDetails, { agreementId: '$recordId' })
    wiredAgreement({ data, error }) {
        if (data) {
            this.agreementType = data.Agreement_Type__c || 'Agreement';
        }
    }

    async handleGenerate() {
        this.isGenerating = true;
        this.errorMessage = '';
        try {
            const cvId = await generateAgreementDocument({ agreementId: this.recordId });
            this.downloadUrl = '/sfc/servlet.shepherd/version/download/' + cvId;
            this.isGenerated = true;
            this.dispatchEvent(new ShowToastEvent({
                title: 'Success',
                message: 'Document generated and attached to this record.',
                variant: 'success'
            }));
        } catch (error) {
            this.errorMessage = 'Generation failed: ' + (error.body?.message || error.message);
        } finally {
            this.isGenerating = false;
        }
    }

    handleDownload() {
        window.open(this.downloadUrl, '_blank');
        this.dispatchEvent(new CloseActionScreenEvent());
    }
}
