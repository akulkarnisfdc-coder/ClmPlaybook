/**
 * ObligationService
 *
 * Creates Obligation__c records from ContentControl tag data sent by the
 * Word Add-in after a document is checked in post-negotiation.
 *
 * Each ContentControl in the Word document can carry a tag of the form:
 *   "OBLIGATION:<description>:<due-date>"
 * e.g. "OBLIGATION:Payment of invoices within 30 days:2026-12-31"
 *
 * The add-in collects these tags and posts them to this service.
 */
public with sharing class ObligationService {

    /**
     * Creates Obligation__c records from a list of tag data maps.
     *
     * @param agreementId  CLM_Agreement__c record Id
     * @param tagData      List of maps: each map has keys "tag", "value", "author"
     * @return             List of created Obligation__c Ids
     */
    @AuraEnabled
    public static List<Id> createObligationsFromTags(
        Id agreementId,
        List<Map<String, String>> tagData
    ) {
        if (agreementId == null || tagData == null || tagData.isEmpty()) {
            throw new AuraHandledException('agreementId and tagData are required.');
        }

        List<Obligation__c> obligations = new List<Obligation__c>();

        for (Map<String, String> tag : tagData) {
            String tagValue = tag.get('tag');
            String textValue = tag.get('value');
            String author = tag.get('author');

            if (String.isBlank(tagValue)) continue;

            // Parse OBLIGATION tags: "OBLIGATION:<description>:<due-date>"
            if (!tagValue.startsWith('OBLIGATION:')) continue;

            String[] parts = tagValue.split(':');
            String description = parts.size() > 1 ? parts[1] : textValue;
            String dueDateStr  = parts.size() > 2 ? parts[2] : null;

            Obligation__c ob = new Obligation__c();
            ob.Agreement__c     = agreementId;
            ob.Obligation_Text__c = String.isNotBlank(description) ? description : textValue;
            ob.Owner_Name__c    = author;
            ob.Status__c        = 'Pending';
            ob.Clause_Source__c = tagValue;

            if (String.isNotBlank(dueDateStr)) {
                try {
                    ob.Due_Date__c = Date.valueOf(dueDateStr);
                } catch (Exception e) {
                    // Invalid date format — skip setting it
                }
            }

            obligations.add(ob);
        }

        if (obligations.isEmpty()) {
            return new List<Id>();
        }

        insert obligations;

        List<Id> ids = new List<Id>();
        for (Obligation__c ob : obligations) {
            ids.add(ob.Id);
        }
        return ids;
    }

    /**
     * Returns all obligations for a given agreement, ordered by due date.
     * @param agreementId  CLM_Agreement__c record Id
     */
    @AuraEnabled(cacheable=true)
    public static List<Obligation__c> getObligationsByAgreement(Id agreementId) {
        return [
            SELECT Id, Name, Obligation_Text__c, Due_Date__c,
                   Owner_Name__c, Status__c, Clause_Source__c
            FROM Obligation__c
            WHERE Agreement__c = :agreementId
            ORDER BY Due_Date__c ASC NULLS LAST
        ];
    }

    /**
     * Updates the status of a single obligation.
     * @param obligationId  Obligation__c record Id
     * @param newStatus     New picklist value
     */
    @AuraEnabled
    public static void updateObligationStatus(Id obligationId, String newStatus) {
        Obligation__c ob = [
            SELECT Id, Status__c FROM Obligation__c WHERE Id = :obligationId LIMIT 1
        ];
        ob.Status__c = newStatus;
        update ob;
    }
}
