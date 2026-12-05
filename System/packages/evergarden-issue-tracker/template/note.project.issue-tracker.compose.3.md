//<%*
tR = "";

const { Templates } = VPS.require("evergarden-templates");
tp = Templates.wrap(tp);

tR = tp.file.content.replace(/^```dataviewjs$.*?^```$/ms, "");

tp.hooks.on_all_templates_executed(() => {
    app.fileManager.processFrontMatter(
        tp.config.target_file,
        (frontmatter) => {
            frontmatter.tags = ["note/issue-tracker", "is/dynamic"];
        }
    )
});

// Set note version to new version
tp.setVersion();
//-%>