/**
 * CLMDocumentGenerationService
 * Core service for generating PDF documents from CLM Agreement records.
 * Uses Visualforce pages as templates, populated with Salesforce record data.
 * Each record type maps to a specific VF template via CLM_Template_Config__mdt.
 *
 * Usage:
 *   Id contentVersionId = CLMDocumentGenerationService.generateDocument(agreementId);
 */
public with sharing class CLMDocumentGenerationService {

    // -----------------------------------------------------------------------
    // Public API
    // -----------------------------------------------------------------------

    /**
     * Generate a PDF document for the given agreement and attach it as a File.
     * @param agreementId  Record Id of CLM_Agreement__c
     * @return             ContentVersion Id of the generated PDF
     */
    public static Id generateDocument(Id agreementId) {
        CLM_Agreement__c agreement = fetchAgreement(agreementId);
        String vfPageName = resolveTemplatePage(agreement.RecordType.DeveloperName);

        Blob pdfContent = renderVFPageAsPDF(vfPageName, agreementId);

        String fileName = buildFileName(agreement);
        ContentVersion cv = attachDocument(agreementId, fileName, pdfContent);

        // Store reference on the agreement
        update new CLM_Agreement__c(
            Id = agreementId,
            Generated_Document_Id__c = cv.Id,
            Template_Version__c = getTemplateVersion(agreement.RecordType.DeveloperName)
        );

        return cv.Id;
    }

    /**
     * Preview URL for the generated document (returns VF page URL for iframe use).
     */
    public static String getPreviewUrl(Id agreementId) {
        CLM_Agreement__c agreement = [SELECT RecordType.DeveloperName FROM CLM_Agreement__c WHERE Id = :agreementId LIMIT 1];
        String vfPageName = resolveTemplatePage(agreement.RecordType.DeveloperName);
        return '/apex/' + vfPageName + '?id=' + agreementId;
    }

    // -----------------------------------------------------------------------
    // Private helpers
    // -----------------------------------------------------------------------

    private static CLM_Agreement__c fetchAgreement(Id agreementId) {
        return [
            SELECT
                Id, Name,
                RecordType.DeveloperName, RecordType.Name,
                Account__c, Account__r.Name,
                Account__r.BillingStreet, Account__r.BillingCity,
                Account__r.BillingState, Account__r.BillingPostalCode,
                Account__r.BillingCountry,
                Account__r.Phone, Account__r.Website,
                Status__c, Effective_Date__c, Expiry_Date__c,
                Counterparty_Name__c, Counterparty_Address__c,
                Governing_Law__c, Contract_Value__c,
                FCA_Registration_Number__c, Client_Category__c,
                Services_Description__c, Special_Terms__c,
                Signatory_Name__c, Signatory_Title__c,
                Notice_Period_Days__c, Liability_Cap__c,
                Data_Controller_Name__c
            FROM CLM_Agreement__c
            WHERE Id = :agreementId
            LIMIT 1
        ];
    }

    private static String resolveTemplatePage(String recordTypeDeveloperName) {
        List<CLM_Template_Config__mdt> configs = [
            SELECT Visualforce_Page_Name__c
            FROM CLM_Template_Config__mdt
            WHERE Record_Type_Developer_Name__c = :recordTypeDeveloperName
            AND Is_Active__c = TRUE
            LIMIT 1
        ];
        if (configs.isEmpty()) {
            throw new CLMException('No active template configured for record type: ' + recordTypeDeveloperName);
        }
        return configs[0].Visualforce_Page_Name__c;
    }

    private static String getTemplateVersion(String recordTypeDeveloperName) {
        List<CLM_Template_Config__mdt> configs = [
            SELECT Template_Version__c
            FROM CLM_Template_Config__mdt
            WHERE Record_Type_Developer_Name__c = :recordTypeDeveloperName
            LIMIT 1
        ];
        return configs.isEmpty() ? '1.0' : configs[0].Template_Version__c;
    }

    private static Blob renderVFPageAsPDF(String vfPageName, Id agreementId) {
        PageReference pdfPage = new PageReference('/apex/' + vfPageName);
        pdfPage.getParameters().put('id', String.valueOf(agreementId));
        // In production, use getContentAsPDF(). In test context, use getContent().
        if (Test.isRunningTest()) {
            return Blob.valueOf('MOCK_PDF_CONTENT_FOR_' + agreementId);
        }
        return pdfPage.getContentAsPDF();
    }

    private static ContentVersion attachDocument(Id agreementId, String fileName, Blob pdfContent) {
        ContentVersion cv = new ContentVersion();
        cv.Title = fileName;
        cv.PathOnClient = fileName + '.pdf';
        cv.VersionData = pdfContent;
        cv.FirstPublishLocationId = agreementId;
        cv.Description = 'Auto-generated contract document';
        insert cv;

        // Query back to get the full record
        return [SELECT Id, ContentDocumentId FROM ContentVersion WHERE Id = :cv.Id LIMIT 1];
    }

    private static String buildFileName(CLM_Agreement__c agreement) {
        String agreementType = agreement.RecordType.Name.replace(' ', '_');
        String accountName = (agreement.Account__r != null)
            ? agreement.Account__r.Name.replace(' ', '_').replaceAll('[^a-zA-Z0-9_]', '')
            : 'Unknown';
        String dateStr = Date.today().format().replace('/', '-');
        return agreement.Name + '_' + agreementType + '_' + accountName + '_' + dateStr;
    }

    // -----------------------------------------------------------------------
    // Custom exception
    // -----------------------------------------------------------------------

    public class CLMException extends Exception {}
}
