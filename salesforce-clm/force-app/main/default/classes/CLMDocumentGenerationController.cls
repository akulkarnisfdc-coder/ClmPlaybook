/**
 * CLMDocumentGenerationController
 * Apex controller exposed to LWC via @AuraEnabled methods.
 * Handles document generation requests from the UI.
 */
public with sharing class CLMDocumentGenerationController {

    /**
     * Generate a document for a given CLM Agreement record.
     * Called from LWC clmGenerateDocument component.
     * @param  agreementId  Id of CLM_Agreement__c record
     * @return              ContentVersion Id of generated PDF
     */
    @AuraEnabled
    public static String generateAgreementDocument(Id agreementId) {
        try {
            Id contentVersionId = CLMDocumentGenerationService.generateDocument(agreementId);
            return contentVersionId;
        } catch (Exception e) {
            throw new AuraHandledException('Document generation failed: ' + e.getMessage());
        }
    }

    /**
     * Get the preview URL for a document (opens VF page in browser/iframe).
     * @param  agreementId  Id of CLM_Agreement__c record
     * @return              Relative URL string
     */
    @AuraEnabled(cacheable=true)
    public static String getDocumentPreviewUrl(Id agreementId) {
        try {
            return CLMDocumentGenerationService.getPreviewUrl(agreementId);
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    /**
     * Retrieve list of available record types for CLM_Agreement__c.
     * Used by the wizard to populate the record type selector.
     * @return  List of record type info maps
     */
    @AuraEnabled(cacheable=true)
    public static List<Map<String, String>> getAvailableRecordTypes() {
        List<Map<String, String>> result = new List<Map<String, String>>();
        Schema.DescribeSObjectResult describeResult = CLM_Agreement__c.SObjectType.getDescribe();
        Map<Id, Schema.RecordTypeInfo> rtInfoMap = describeResult.getRecordTypeInfosById();

        for (Schema.RecordTypeInfo rti : rtInfoMap.values()) {
            if (!rti.isMaster() && rti.isAvailable()) {
                Map<String, String> rtMap = new Map<String, String>();
                rtMap.put('id', rti.getRecordTypeId());
                rtMap.put('name', rti.getName());
                rtMap.put('developerName', rti.getDeveloperName());
                result.add(rtMap);
            }
        }
        result.sort();
        return result;
    }

    /**
     * Get all generated documents (ContentVersion) attached to an agreement.
     * @param  agreementId  Id of CLM_Agreement__c
     * @return              List of ContentDocument info maps
     */
    @AuraEnabled(cacheable=true)
    public static List<Map<String, String>> getGeneratedDocuments(Id agreementId) {
        List<Map<String, String>> docs = new List<Map<String, String>>();

        List<ContentDocumentLink> links = [
            SELECT ContentDocumentId,
                   ContentDocument.Title,
                   ContentDocument.FileExtension,
                   ContentDocument.CreatedDate,
                   ContentDocument.ContentSize,
                   ContentDocument.LatestPublishedVersion.Id
            FROM ContentDocumentLink
            WHERE LinkedEntityId = :agreementId
            AND ContentDocument.FileExtension = 'pdf'
            ORDER BY ContentDocument.CreatedDate DESC
            LIMIT 10
        ];

        for (ContentDocumentLink cdl : links) {
            Map<String, String> doc = new Map<String, String>();
            doc.put('id', cdl.ContentDocument.LatestPublishedVersion.Id);
            doc.put('title', cdl.ContentDocument.Title);
            doc.put('extension', cdl.ContentDocument.FileExtension);
            doc.put('createdDate', String.valueOf(cdl.ContentDocument.CreatedDate));
            doc.put('downloadUrl', '/sfc/servlet.shepherd/version/download/' + cdl.ContentDocument.LatestPublishedVersion.Id);
            docs.add(doc);
        }
        return docs;
    }

    /**
     * Fetch a specific agreement with all fields needed by the wizard for review.
     */
    @AuraEnabled(cacheable=true)
    public static CLM_Agreement__c getAgreementDetails(Id agreementId) {
        try {
            return [
                SELECT
                    Id, Name, Status__c, Agreement_Type__c,
                    Effective_Date__c, Expiry_Date__c,
                    Account__c, Account__r.Name,
                    Account__r.BillingStreet, Account__r.BillingCity,
                    Account__r.BillingState, Account__r.BillingPostalCode,
                    Account__r.BillingCountry,
                    Counterparty_Name__c, Counterparty_Address__c,
                    Governing_Law__c, Contract_Value__c,
                    FCA_Registration_Number__c, Client_Category__c,
                    Services_Description__c, Special_Terms__c,
                    Signatory_Name__c, Signatory_Title__c,
                    Notice_Period_Days__c, Liability_Cap__c,
                    Data_Controller_Name__c, Template_Version__c,
                    Generated_Document_Id__c,
                    RecordType.Name, RecordType.DeveloperName,
                    CreatedDate, LastModifiedDate
                FROM CLM_Agreement__c
                WHERE Id = :agreementId
                LIMIT 1
            ];
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    /**
     * Search accounts for the wizard account lookup.
     */
    @AuraEnabled(cacheable=true)
    public static List<Account> searchAccounts(String searchTerm) {
        String searchPattern = '%' + searchTerm + '%';
        return [
            SELECT Id, Name, BillingStreet, BillingCity, BillingState,
                   BillingPostalCode, BillingCountry, Phone, Website
            FROM Account
            WHERE Name LIKE :searchPattern
            ORDER BY Name
            LIMIT 10
        ];
    }
}
