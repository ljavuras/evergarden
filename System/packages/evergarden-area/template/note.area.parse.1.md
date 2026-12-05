//<%*
tR = "";

const { Templates } = VPS.require("evergarden-templates");
tp = Templates.wrap(tp);

const metadata = app.metadataCache.getFileCache(tp.config.target_file);

// Parsing logic
const fm_text = tp.file.content.slice(0, metadata.sections[0].position.end.offset)

// Save parsed object to tp
tp.setParsed({
    fm_text,
});
//-%>