/**
 * Journal entries
 * 
 * @author Ljavuras <ljavuras.py@gmail.com>
 */

class Entry extends VPS.Package {
    autoUIs = [
        // Parent entry
        {
            position: { zone: "sob", order: 10 },
            condition: (view) => view instanceof obsidian.MarkdownView
                && this.showParentsNComments(view.file?.path),
            content: "```datacorejsx\n" +
                    `await cJS(({ Datacore }) => dc = Datacore.wrap(dc));
                    const { EntryParent } = await dc.require("evergarden-entry", "Entry");
                    return <EntryParent path={dc.currentPath()} />` +
                    "\n```",
        },
        // Comments
        {
            position: { zone: "eof", order: 10 },
            condition: (view) => view instanceof obsidian.MarkdownView
                && this.showParentsNComments(view.file?.path),
            content: "```datacorejsx\n" +
                    `await cJS(({ Datacore }) => dc = Datacore.wrap(dc));
                    const { Comments } = await dc.require("evergarden-entry", "Entry");
                    return <Comments path={dc.currentPath()} />` +
                    "\n```",
        },
    ];

    onload() {
        this.autoUIs.forEach((uiSpec) => this.registerAutoUI(uiSpec));
    }
    
    get api() {
        return {
            tags: ["note/entry", "is/personal"],
        }
    }

    showParentsNComments(path) {
        if (path.startsWith("System/")) return false;

        const isDynamicTagRegex = new RegExp(String.raw`^#is\/dynamic($|\/)`);
        const cache = this.app.metadataCache.getCache(path);
        const tags = obsidian.getAllTags(cache);
        if (tags?.some(t => isDynamicTagRegex.test(t))) return false;
    
        return true;
    }
}