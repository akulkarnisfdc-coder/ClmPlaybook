/**
 * DocumentClauseController
 *
 * Provides @AuraEnabled methods for browsing the DocumentClause__c library.
 * Called by the Word Add-in via the Node.js backend Salesforce proxy.
 */
public with sharing class DocumentClauseController {

    /**
     * Returns a list of clauses filtered by category and/or agreement record type.
     * @param category     Picklist value from DocumentClause__c.Category__c (empty = all)
     * @param recordType   Developer name of the CLM_Agreement__c record type (empty = all)
     */
    @AuraEnabled(cacheable=true)
    public static List<DocumentClause__c> getClauses(String category, String recordType) {
        String baseQuery = 'SELECT Id, Name, Clause_Text__c, Category__c, Severity__c, ' +
                           'Keywords__c, Is_Fallback__c, Agreement_Record_Types__c, ' +
                           'Parent_Clause__c ' +
                           'FROM DocumentClause__c';

        List<String> conditions = new List<String>();

        if (String.isNotBlank(category)) {
            conditions.add('Category__c = :category');
        }

        if (String.isNotBlank(recordType)) {
            // Agreement_Record_Types__c stores a comma-separated list of developer names
            String likePattern = '%' + recordType + '%';
            conditions.add('(Agreement_Record_Types__c LIKE :likePattern OR Agreement_Record_Types__c = null)');
        }

        if (!conditions.isEmpty()) {
            baseQuery += ' WHERE ' + String.join(conditions, ' AND ');
        }

        baseQuery += ' ORDER BY Category__c, Name LIMIT 200';

        return Database.query(baseQuery);
    }

    /**
     * Full-text search across clause name, text, and keywords.
     * @param searchTerm  The term to search for
     */
    @AuraEnabled(cacheable=true)
    public static List<DocumentClause__c> searchClauses(String searchTerm) {
        if (String.isBlank(searchTerm)) {
            return new List<DocumentClause__c>();
        }

        String searchQuery = 'FIND :searchTerm IN ALL FIELDS ' +
                             'RETURNING DocumentClause__c(' +
                             '  Id, Name, Clause_Text__c, Category__c, Severity__c, ' +
                             '  Keywords__c, Is_Fallback__c, Agreement_Record_Types__c ' +
                             '  ORDER BY Name LIMIT 50' +
                             ')';

        List<List<SObject>> results = Search.query(searchQuery);
        if (results.isEmpty()) {
            return new List<DocumentClause__c>();
        }
        return (List<DocumentClause__c>) results[0];
    }

    /**
     * Returns a single clause and its fallback variants.
     * @param clauseId  The Id of the primary (parent) clause
     */
    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getClauseWithFallbacks(Id clauseId) {
        DocumentClause__c primary = [
            SELECT Id, Name, Clause_Text__c, Category__c, Severity__c,
                   Keywords__c, Is_Fallback__c, Agreement_Record_Types__c
            FROM DocumentClause__c
            WHERE Id = :clauseId
            LIMIT 1
        ];

        List<DocumentClause__c> fallbacks = [
            SELECT Id, Name, Clause_Text__c, Category__c, Severity__c
            FROM DocumentClause__c
            WHERE Parent_Clause__c = :clauseId
            AND Is_Fallback__c = true
            ORDER BY Name
        ];

        return new Map<String, Object>{
            'primary'   => primary,
            'fallbacks' => fallbacks
        };
    }
}
