/**
 * Office.js Word API helpers.
 *
 * All functions must be called inside Word.run() wrappers because the
 * Office.js proxy objects are only valid within a single run() context.
 */

/* global Word */

export interface ContentControlInfo {
  tag: string;
  title: string;
  text: string;
}

/**
 * Inserts a plain-text ContentControl at the current selection.
 * The tag stores the Salesforce field API name (e.g. "CLM_Agreement__c.Counterparty_Name__c").
 */
export async function insertFieldControl(tag: string, label: string): Promise<void> {
  return Word.run(async (context) => {
    const selection = context.document.getSelection();
    const cc = selection.insertContentControl();
    cc.tag = tag;
    cc.title = label;
    cc.placeholderText = `{{${tag}}}`;
    cc.appearance = Word.ContentControlAppearance.tags;
    cc.cannotEdit = false;  // Allow editing during draft; lock after generation
    cc.cannotDelete = false;
    await context.sync();
  });
}

/**
 * Inserts a rich-text ContentControl for an entire clause body.
 */
export async function insertClauseControl(clauseId: string, clauseName: string, clauseText: string): Promise<void> {
  return Word.run(async (context) => {
    const selection = context.document.getSelection();
    // Insert the clause text first, then wrap it
    selection.insertText(clauseText, Word.InsertLocation.replace);
    await context.sync();

    const selection2 = context.document.getSelection();
    const cc = selection2.insertContentControl();
    cc.tag = `CLAUSE:${clauseId}`;
    cc.title = clauseName;
    cc.appearance = Word.ContentControlAppearance.boundingBox;
    await context.sync();
  });
}

/**
 * Returns all ContentControls in the document with their tags and current text.
 */
export async function getAllContentControls(): Promise<ContentControlInfo[]> {
  return Word.run(async (context) => {
    const ccs = context.document.body.contentControls;
    ccs.load('items/tag,items/title,items/text');
    await context.sync();
    return ccs.items.map(cc => ({
      tag: cc.tag,
      title: cc.title,
      text: cc.text,
    }));
  });
}

/**
 * Returns all tracked changes with author and type information.
 * Used for "Negotiation Dashboard" integration with Salesforce.
 */
export async function getTrackedChanges(): Promise<{ author: string; type: string; date?: string }[]> {
  return Word.run(async (context) => {
    const changes = context.document.body.getTrackedChanges();
    changes.load('items/author,items/type,items/date');
    await context.sync();
    return changes.items.map(c => ({
      author: c.author,
      type: c.type,
      date: c.date?.toISOString(),
    }));
  });
}

/**
 * Exports the full document as an OOXML (XML) string, then base64-encodes it.
 * Used by UploadTemplate to send the .docx back to Salesforce.
 */
export async function getDocumentAsBase64(): Promise<string> {
  return Word.run(async (context) => {
    const body = context.document.body;
    const ooxml = body.getOoxml();
    await context.sync();
    // btoa works for ASCII; for full binary fidelity use TextEncoder
    const bytes = new TextEncoder().encode(ooxml.value);
    let binary = '';
    bytes.forEach(b => { binary += String.fromCharCode(b); });
    return btoa(binary);
  });
}

/**
 * Accepts all tracked changes in the document (used before final upload).
 */
export async function acceptAllTrackedChanges(): Promise<void> {
  return Word.run(async (context) => {
    const changes = context.document.body.getTrackedChanges();
    changes.load('items');
    await context.sync();
    changes.items.forEach(c => c.accept());
    await context.sync();
  });
}

/**
 * Locks (makes read-only) all ContentControls whose tags match a given prefix.
 * e.g. lockControlsByTagPrefix('CLAUSE:restricted') to freeze indemnity clauses.
 */
export async function lockControlsByTagPrefix(prefix: string): Promise<number> {
  return Word.run(async (context) => {
    const ccs = context.document.body.contentControls;
    ccs.load('items/tag');
    await context.sync();
    let count = 0;
    ccs.items.forEach(cc => {
      if (cc.tag.startsWith(prefix)) {
        cc.cannotEdit = true;
        cc.cannotDelete = true;
        count++;
      }
    });
    await context.sync();
    return count;
  });
}
