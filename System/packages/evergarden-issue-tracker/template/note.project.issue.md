<%*
/**
 * Issue note
 * 
 * @version 4
 * @author ljavuras <ljavuras.py@gmail.com>
 */

const { Obsidian, Script } = await cJS();
const { Templater } = VPS.require("violet-templater");
const { Projects } = VPS.require("evergarden-project");
const { IssueTracker } = VPS.require("evergarden-issue-tracker");

tp = Templater.wrap(tp);

const current_path = tp.config.target_file.path;
const project = Projects.getProjectByPath(current_path);

const info = IssueTracker.popIssueInfo();
let { no, title, labels, content } = info ?? {};
if (!info) {
    no = Math.max(datacore?.query(
        `@page and path("${tp.file.folder(true)}") and #note/issue`
    ).map(p => p.value("issue/no"))) + 1;
    title = tp.file.title;
    labels = [];
    content = "";
}
const config = IssueTracker.config;

// Move file to issues' folder
const issuesPath = project.path + (config.subPath? "/" + config.subPath : "");
if (!current_path.startsWith(issuesPath + "/")) {
    await tp.file.move(`${issuesPath}/${tp.file.title}`);
}

tR += await tp.include("[[system.common]]");  // Include common template
Script.template.setInfo(tp);  // Template info
tp.setFrontMatter({
    'project/issue-tracker': new Obsidian.Link(project.issueTracker, current_path).toString(),
    'issue/no'             : no,
    'issue/status'         : 'open',
    'issue/labels'         : labels,
});

tp.addTags(['note/issue']);
-%>

# <% title %>

<% content %>