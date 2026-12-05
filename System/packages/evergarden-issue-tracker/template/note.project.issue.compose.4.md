//<%*
tR = "";

const { Templates } = VPS.require("evergarden-templates");
tp = Templates.wrap(tp);

const parsed = tp.getParsed();
if (!parsed) return;

// Construct note content from `parsed` object
tR = parsed.content
    .replace(/^```datacoretsx$.*?^```$/ms, "")
    .replace(/^```datacoretsx$.*?^```$\r?\n/ms, "");

// Set note version to new version
tp.setVersion();
//-%>