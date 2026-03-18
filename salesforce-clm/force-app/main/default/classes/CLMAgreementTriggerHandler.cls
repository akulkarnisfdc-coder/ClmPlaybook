/**
 * CLMAgreementTriggerHandler
 * Handles all trigger logic for CLM_Agreement__c.
 * Keeps business rules in a testable class, separate from the trigger entry point.
 */
public with sharing class CLMAgreementTriggerHandler {

    // -----------------------------------------------------------------------
    // Before Insert
    // -----------------------------------------------------------------------

    public void onBeforeInsert(List<CLM_Agreement__c> newRecords) {
        setDefaultStatus(newRecords);
    }

    // -----------------------------------------------------------------------
    // Before Update
    // -----------------------------------------------------------------------

    public void onBeforeUpdate(List<CLM_Agreement__c> newRecords, Map<Id, CLM_Agreement__c> oldMap) {
        validateStatusTransitions(newRecords, oldMap);
    }

    // -----------------------------------------------------------------------
    // After Insert
    // -----------------------------------------------------------------------

    public void onAfterInsert(List<CLM_Agreement__c> newRecords) {
        // No auto-generation on insert; user triggers from UI
    }

    // -----------------------------------------------------------------------
    // After Update
    // -----------------------------------------------------------------------

    public void onAfterUpdate(List<CLM_Agreement__c> newRecords, Map<Id, CLM_Agreement__c> oldMap) {
        List<Id> toRegenerate = new List<Id>();
        for (CLM_Agreement__c ag : newRecords) {
            CLM_Agreement__c old = oldMap.get(ag.Id);
            // Auto-regenerate document if key fields changed while status is Approved
            if (ag.Status__c == 'Approved' && keyFieldsChanged(ag, old)) {
                toRegenerate.add(ag.Id);
            }
        }
        if (!toRegenerate.isEmpty()) {
            regenerateDocumentsAsync(toRegenerate);
        }
    }

    // -----------------------------------------------------------------------
    // Private helpers
    // -----------------------------------------------------------------------

    private void setDefaultStatus(List<CLM_Agreement__c> newRecords) {
        for (CLM_Agreement__c ag : newRecords) {
            if (String.isBlank(ag.Status__c)) {
                ag.Status__c = 'Draft';
            }
        }
    }

    private void validateStatusTransitions(List<CLM_Agreement__c> newRecords, Map<Id, CLM_Agreement__c> oldMap) {
        // Prevent moving back from Executed/Terminated without specific reason
        Set<String> finalStatuses = new Set<String>{ 'Executed', 'Terminated' };
        for (CLM_Agreement__c ag : newRecords) {
            CLM_Agreement__c old = oldMap.get(ag.Id);
            if (finalStatuses.contains(old.Status__c) && old.Status__c != ag.Status__c) {
                // Allow admins to change final status; block for others
                if (!FeatureManagement.checkPermission('CLM_Admin_Override')) {
                    ag.Status__c.addError(
                        'Cannot change status from ' + old.Status__c + '. Contact your CLM Administrator.'
                    );
                }
            }
        }
    }

    private Boolean keyFieldsChanged(CLM_Agreement__c newAg, CLM_Agreement__c oldAg) {
        return newAg.Effective_Date__c != oldAg.Effective_Date__c
            || newAg.Expiry_Date__c != oldAg.Expiry_Date__c
            || newAg.Counterparty_Name__c != oldAg.Counterparty_Name__c
            || newAg.Services_Description__c != oldAg.Services_Description__c
            || newAg.Special_Terms__c != oldAg.Special_Terms__c
            || newAg.Governing_Law__c != oldAg.Governing_Law__c;
    }

    @future
    private static void regenerateDocumentsAsync(List<Id> agreementIds) {
        for (Id agId : agreementIds) {
            try {
                CLMDocumentGenerationService.generateDocument(agId);
            } catch (Exception e) {
                // Log but don't fail the save operation
                System.debug(LoggingLevel.ERROR, 'Auto-regen failed for ' + agId + ': ' + e.getMessage());
            }
        }
    }
}
