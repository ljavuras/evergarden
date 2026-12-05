//<%*
tR = "";

const { Templates } = VPS.require("evergarden-templates");
tp = Templates.wrap(tp);

const parsed = tp.getParsed();
if (!parsed) return;

// Construct note content from `parsed` object
tR = parsed.fm_text + "\n";

// Set note version to new version
tp.setVersion();
//-%>