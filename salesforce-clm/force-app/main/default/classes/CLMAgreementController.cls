/**
 * CLMAgreementController
 * Controller for Visualforce document templates.
 * Each VF page (FCA, DPA, NDA, etc.) uses this single controller.
 * Field mapping from Salesforce → document placeholders happens here.
 */
public with sharing class CLMAgreementController {

    // The agreement record - accessible from all VF pages
    public CLM_Agreement__c agreement { get; private set; }

    // Derived / computed fields for templates
    public String companyName       { get; private set; }
    public String companyAddress    { get; private set; }
    public String companyPhone      { get; private set; }
    public String companyWebsite    { get; private set; }
    public String effectiveDateStr  { get; private set; }
    public String expiryDateStr     { get; private set; }
    public String todayStr          { get; private set; }
    public String agreementYear     { get; private set; }

    public CLMAgreementController() {
        Id agreementId = ApexPages.currentPage().getParameters().get('id');
        if (agreementId == null) {
            ApexPages.addMessage(new ApexPages.Message(
                ApexPages.Severity.ERROR, 'Agreement ID is required.'
            ));
            return;
        }

        loadAgreement(agreementId);
        computeDerivedFields();
    }

    // -----------------------------------------------------------------------
    // Private helpers
    // -----------------------------------------------------------------------

    private void loadAgreement(Id agreementId) {
        try {
            agreement = [
                SELECT
                    Id, Name, Status__c,
                    RecordType.Name, RecordType.DeveloperName,
                    Account__c, Account__r.Name,
                    Account__r.BillingStreet, Account__r.BillingCity,
                    Account__r.BillingState, Account__r.BillingPostalCode,
                    Account__r.BillingCountry, Account__r.Phone, Account__r.Website,
                    Effective_Date__c, Expiry_Date__c,
                    Counterparty_Name__c, Counterparty_Address__c,
                    Governing_Law__c, Contract_Value__c,
                    FCA_Registration_Number__c, Client_Category__c,
                    Services_Description__c, Special_Terms__c,
                    Signatory_Name__c, Signatory_Title__c,
                    Notice_Period_Days__c, Liability_Cap__c,
                    Data_Controller_Name__c, Template_Version__c
                FROM CLM_Agreement__c
                WHERE Id = :agreementId
                LIMIT 1
            ];
        } catch (QueryException e) {
            ApexPages.addMessage(new ApexPages.Message(
                ApexPages.Severity.ERROR, 'Agreement not found: ' + agreementId
            ));
        }
    }

    private void computeDerivedFields() {
        if (agreement == null) return;

        // ---- Company Name: Account Name → Company Name ----
        companyName = (agreement.Account__r != null && String.isNotBlank(agreement.Account__r.Name))
            ? agreement.Account__r.Name
            : '[Company Name]';

        // ---- Company Address: Account Billing Address → Company Address ----
        companyAddress = buildAddress(
            agreement.Account__r?.BillingStreet,
            agreement.Account__r?.BillingCity,
            agreement.Account__r?.BillingState,
            agreement.Account__r?.BillingPostalCode,
            agreement.Account__r?.BillingCountry
        );

        companyPhone   = agreement.Account__r?.Phone   ?? '';
        companyWebsite = agreement.Account__r?.Website ?? '';

        // ---- Date formatting ----
        Datetime now = Datetime.now();
        todayStr       = now.format('dd MMMM yyyy');
        agreementYear  = String.valueOf(now.year());

        effectiveDateStr = agreement.Effective_Date__c != null
            ? Datetime.newInstance(agreement.Effective_Date__c, Time.newInstance(0,0,0,0)).format('dd MMMM yyyy')
            : '[Effective Date]';

        expiryDateStr = agreement.Expiry_Date__c != null
            ? Datetime.newInstance(agreement.Expiry_Date__c, Time.newInstance(0,0,0,0)).format('dd MMMM yyyy')
            : '[Expiry Date]';
    }

    private String buildAddress(String street, String city, String state, String postCode, String country) {
        List<String> parts = new List<String>();
        if (String.isNotBlank(street))   parts.add(street);
        if (String.isNotBlank(city))     parts.add(city);
        if (String.isNotBlank(state))    parts.add(state);
        if (String.isNotBlank(postCode)) parts.add(postCode);
        if (String.isNotBlank(country))  parts.add(country);
        return parts.isEmpty() ? '[Company Address]' : String.join(parts, ', ');
    }
}
