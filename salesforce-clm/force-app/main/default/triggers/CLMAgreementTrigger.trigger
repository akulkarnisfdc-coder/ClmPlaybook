/**
 * CLMAgreementTrigger
 * Single trigger for CLM_Agreement__c - delegates to handler class.
 */
trigger CLMAgreementTrigger on CLM_Agreement__c (
    before insert,
    before update,
    after insert,
    after update
) {
    CLMAgreementTriggerHandler handler = new CLMAgreementTriggerHandler();

    if (Trigger.isBefore) {
        if (Trigger.isInsert) handler.onBeforeInsert(Trigger.new);
        if (Trigger.isUpdate) handler.onBeforeUpdate(Trigger.new, Trigger.oldMap);
    }

    if (Trigger.isAfter) {
        if (Trigger.isInsert) handler.onAfterInsert(Trigger.new);
        if (Trigger.isUpdate) handler.onAfterUpdate(Trigger.new, Trigger.oldMap);
    }
}
