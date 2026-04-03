/**
 * DocumentTemplateController
 *
 * Handles Word document template uploads from the Word Add-in.
 * The add-in sends the .docx as a base64 string; this class saves it as
 * a ContentVersion and creates/updates a DocumentTemplate__c record.
 */
public with sharing class DocumentTemplateController {

    /**
     * Saves an uploaded Word template to Salesforce Files and creates
     * a DocumentTemplate__c record linking to it.
     *
     * @param agreementRecordType  Developer name of the CLM_Agreement__c record type
     * @param base64Content        Base64-encoded .docx binary
     * @param fileName             Display name for the template (without extension)
     * @return                     The Id of the created/updated DocumentTemplate__c record
     */
    @AuraEnabled
    public static Id saveWordTemplate(
        String agreementRecordType,
        String base64Content,
        String fileName
    ) {
        if (String.isBlank(base64Content) || String.isBlank(fileName)) {
            throw new AuraHandledException('fileName and base64Content are required.');
        }

        // 1. Create the ContentVersion (file in Salesforce Files)
        ContentVersion cv = new ContentVersion();
        cv.Title = fileName;
        cv.PathOnClient = fileName + '.docx';
        cv.VersionData = EncodingUtil.base64Decode(base64Content);
        cv.IsMajorVersion = true;
        insert cv;

        // Retrieve the ContentDocumentId for the newly inserted version
        Id contentDocumentId = [
            SELECT ContentDocumentId
            FROM ContentVersion
            WHERE Id = :cv.Id
            LIMIT 1
        ].ContentDocumentId;

        // 2. Check whether a DocumentTemplate__c already exists for this record type
        List<DocumentTemplate__c> existing = [
            SELECT Id, Template_File_Id__c, Version__c
            FROM DocumentTemplate__c
            WHERE Agreement_Record_Type__c = :agreementRecordType
            LIMIT 1
        ];

        DocumentTemplate__c template;
        if (!existing.isEmpty()) {
            template = existing[0];
            template.Template_File_Id__c = String.valueOf(contentDocumentId);
            template.Version__c = (template.Version__c == null ? 1 : template.Version__c + 1);
            update template;
        } else {
            template = new DocumentTemplate__c(
                Name = fileName,
                Agreement_Record_Type__c = agreementRecordType,
                Template_File_Id__c = String.valueOf(contentDocumentId),
                Is_Active__c = true,
                Version__c = 1.0
            );
            insert template;
        }

        // 3. Link the ContentDocument to the DocumentTemplate__c record
        ContentDocumentLink link = new ContentDocumentLink();
        link.ContentDocumentId = contentDocumentId;
        link.LinkedEntityId = template.Id;
        link.ShareType = 'V';
        link.Visibility = 'InternalUsers';
        insert link;

        return template.Id;
    }

    /**
     * Returns all active DocumentTemplate__c records ordered by name.
     */
    @AuraEnabled(cacheable=true)
    public static List<DocumentTemplate__c> getActiveTemplates() {
        return [
            SELECT Id, Name, Agreement_Record_Type__c, Template_File_Id__c,
                   Description__c, Version__c, Is_Active__c
            FROM DocumentTemplate__c
            WHERE Is_Active__c = true
            ORDER BY Name
        ];
    }

    /**
     * Returns the download URL for a template's latest ContentVersion.
     * @param templateId  DocumentTemplate__c record Id
     */
    @AuraEnabled(cacheable=true)
    public static String getTemplateDownloadUrl(Id templateId) {
        DocumentTemplate__c template = [
            SELECT Template_File_Id__c
            FROM DocumentTemplate__c
            WHERE Id = :templateId
            LIMIT 1
        ];

        if (String.isBlank(template.Template_File_Id__c)) {
            return null;
        }

        // Return the latest content version download path
        List<ContentVersion> versions = [
            SELECT Id
            FROM ContentVersion
            WHERE ContentDocumentId = :template.Template_File_Id__c
            AND IsLatest = true
            LIMIT 1
        ];

        if (versions.isEmpty()) return null;
        return '/sfc/servlet.shepherd/version/download/' + versions[0].Id;
    }
}
