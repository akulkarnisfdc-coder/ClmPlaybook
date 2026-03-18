/**
 * CLMDocumentGenerationServiceTest
 * Unit tests for document generation service and controller.
 */
@isTest
private class CLMDocumentGenerationServiceTest {

    // -----------------------------------------------------------------------
    // Test data setup
    // -----------------------------------------------------------------------

    @TestSetup
    static void makeData() {
        Account acc = new Account(
            Name = 'Test Financial Services Ltd',
            BillingStreet = '1 Canada Square',
            BillingCity = 'London',
            BillingState = 'England',
            BillingPostalCode = 'E14 5AB',
            BillingCountry = 'United Kingdom',
            Phone = '+44 20 7946 0000',
            Website = 'https://testfinancial.co.uk'
        );
        insert acc;

        // Get record type IDs
        Map<String, Id> rtMap = getRecordTypeMap();

        List<CLM_Agreement__c> agreements = new List<CLM_Agreement__c>();

        // FCA Agreement
        agreements.add(new CLM_Agreement__c(
            Account__c = acc.Id,
            RecordTypeId = rtMap.get('FCA_Agreement'),
            Status__c = 'Draft',
            Effective_Date__c = Date.today(),
            Expiry_Date__c = Date.today().addYears(1),
            Governing_Law__c = 'England and Wales',
            FCA_Registration_Number__c = '123456',
            Client_Category__c = 'Retail Client',
            Signatory_Name__c = 'Jane Smith',
            Signatory_Title__c = 'Director',
            Services_Description__c = 'Investment advisory services'
        ));

        // DPA Agreement
        agreements.add(new CLM_Agreement__c(
            Account__c = acc.Id,
            RecordTypeId = rtMap.get('DPA_Agreement'),
            Status__c = 'Draft',
            Effective_Date__c = Date.today(),
            Governing_Law__c = 'England and Wales',
            Data_Controller_Name__c = 'Test Financial Services Ltd',
            Signatory_Name__c = 'John Doe',
            Signatory_Title__c = 'DPO'
        ));

        // NDA Agreement
        agreements.add(new CLM_Agreement__c(
            Account__c = acc.Id,
            RecordTypeId = rtMap.get('NDA_Agreement'),
            Status__c = 'Draft',
            Effective_Date__c = Date.today(),
            Expiry_Date__c = Date.today().addYears(2),
            Governing_Law__c = 'England and Wales'
        ));

        insert agreements;
    }

    // -----------------------------------------------------------------------
    // Tests: CLMDocumentGenerationService
    // -----------------------------------------------------------------------

    @isTest
    static void testGenerateDocumentFCA() {
        CLM_Agreement__c agreement = getAgreementByType('FCA_Agreement');
        Test.startTest();
        Id cvId = CLMDocumentGenerationService.generateDocument(agreement.Id);
        Test.stopTest();

        System.assertNotEquals(null, cvId, 'ContentVersion Id should be returned');

        CLM_Agreement__c updated = [SELECT Generated_Document_Id__c FROM CLM_Agreement__c WHERE Id = :agreement.Id];
        System.assertEquals(String.valueOf(cvId), updated.Generated_Document_Id__c);
    }

    @isTest
    static void testGenerateDocumentDPA() {
        CLM_Agreement__c agreement = getAgreementByType('DPA_Agreement');
        Test.startTest();
        Id cvId = CLMDocumentGenerationService.generateDocument(agreement.Id);
        Test.stopTest();
        System.assertNotEquals(null, cvId);
    }

    @isTest
    static void testGetPreviewUrl() {
        CLM_Agreement__c agreement = getAgreementByType('FCA_Agreement');
        Test.startTest();
        String url = CLMDocumentGenerationService.getPreviewUrl(agreement.Id);
        Test.stopTest();
        System.assert(url.contains('CLM_FCATemplate'), 'URL should reference FCA template page');
        System.assert(url.contains(agreement.Id), 'URL should include the agreement Id');
    }

    @isTest
    static void testInvalidAgreementId() {
        try {
            Test.startTest();
            CLMDocumentGenerationService.generateDocument('001000000000001AAA');
            Test.stopTest();
            System.assert(false, 'Should have thrown an exception');
        } catch (Exception e) {
            System.assert(e.getMessage() != null);
        }
    }

    // -----------------------------------------------------------------------
    // Tests: CLMDocumentGenerationController
    // -----------------------------------------------------------------------

    @isTest
    static void testControllerGenerateDocument() {
        CLM_Agreement__c agreement = getAgreementByType('FCA_Agreement');
        Test.startTest();
        String cvId = CLMDocumentGenerationController.generateAgreementDocument(agreement.Id);
        Test.stopTest();
        System.assertNotEquals(null, cvId);
    }

    @isTest
    static void testControllerGetAvailableRecordTypes() {
        Test.startTest();
        List<Map<String, String>> rtList = CLMDocumentGenerationController.getAvailableRecordTypes();
        Test.stopTest();
        System.assert(rtList.size() > 0, 'Should return at least one record type');
    }

    @isTest
    static void testControllerGetAgreementDetails() {
        CLM_Agreement__c agreement = getAgreementByType('FCA_Agreement');
        Test.startTest();
        CLM_Agreement__c result = CLMDocumentGenerationController.getAgreementDetails(agreement.Id);
        Test.stopTest();
        System.assertEquals(agreement.Id, result.Id);
        System.assertEquals('Test Financial Services Ltd', result.Account__r.Name);
    }

    @isTest
    static void testControllerSearchAccounts() {
        Test.startTest();
        List<Account> results = CLMDocumentGenerationController.searchAccounts('Test');
        Test.stopTest();
        System.assert(results.size() > 0, 'Should find the test account');
    }

    @isTest
    static void testControllerGetGeneratedDocuments() {
        CLM_Agreement__c agreement = getAgreementByType('FCA_Agreement');
        // Generate a document first
        CLMDocumentGenerationController.generateAgreementDocument(agreement.Id);

        Test.startTest();
        List<Map<String, String>> docs = CLMDocumentGenerationController.getGeneratedDocuments(agreement.Id);
        Test.stopTest();
        // In test mode, content may not render, but method should not throw
        System.assertNotEquals(null, docs);
    }

    // -----------------------------------------------------------------------
    // Tests: CLMAgreementController (VF controller)
    // -----------------------------------------------------------------------

    @isTest
    static void testVFControllerFCA() {
        CLM_Agreement__c agreement = getAgreementByType('FCA_Agreement');
        Test.startTest();
        PageReference vfPage = Page.CLM_FCATemplate;
        vfPage.getParameters().put('id', agreement.Id);
        Test.setCurrentPage(vfPage);
        CLMAgreementController ctrl = new CLMAgreementController();
        Test.stopTest();

        System.assertNotEquals(null, ctrl.agreement);
        System.assertEquals('Test Financial Services Ltd', ctrl.companyName);
        System.assert(ctrl.companyAddress.contains('London'));
    }

    @isTest
    static void testVFControllerNoId() {
        Test.startTest();
        PageReference vfPage = Page.CLM_FCATemplate;
        Test.setCurrentPage(vfPage);
        CLMAgreementController ctrl = new CLMAgreementController();
        Test.stopTest();
        System.assertEquals(null, ctrl.agreement);
    }

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------

    private static Map<String, Id> getRecordTypeMap() {
        Map<String, Id> result = new Map<String, Id>();
        for (RecordType rt : [SELECT Id, DeveloperName FROM RecordType WHERE SObjectType = 'CLM_Agreement__c']) {
            result.put(rt.DeveloperName, rt.Id);
        }
        return result;
    }

    private static CLM_Agreement__c getAgreementByType(String developerName) {
        Id rtId = getRecordTypeMap().get(developerName);
        return [SELECT Id FROM CLM_Agreement__c WHERE RecordTypeId = :rtId LIMIT 1];
    }
}
