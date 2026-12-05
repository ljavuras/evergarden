/**
 * @author Ljavuras <ljavuras.py@gmail.com>
 */

const { obsidian, app, Script } = await cJS();
const { Templates } = VPS.require("evergarden-templates");

const {
    Badge,
    ClickableIcon,
    Button,
    SelfHandledInternalLink,
} = await dc.require("evergarden-design-system", "Primitive");

const {
    List,
    ListItem,
} = await dc.require("evergarden-design-system", "Layout");

const { useState, useEffect, useRef } = dc;

const FM_TEMPLATE_NAME = Templates.getFrontmatterKey("template");
const FM_TEMPLATE_VERSION = Templates.getFrontmatterKey("templateVersion");

type TemplateInfo = {
    source: { type: "plugin" | "package", id: string },
    file: obsidian.TFile,
    version: number,
    excerpt: string,
    existingVersions: Set<number>,
    updatableVersions: Set<number>,
    notes: {
        latest: Set<_MarkdownPage>,
        updatable: Set<_MarkdownPage>,
        outdated: Set<_MarkdownPage>,
    },
}

/** Group header, grouping templates from the same package or plugin */
function TemplateSource({ source } : { source: {type: string, id: string} }) {
    if (!source) return;
    const name = source.type === "package"
        ? globalThis.VPS.getPackageNameById(source.id)
        : app.plugins.plugins[source.id].manifest.name;
    const path = (source.type === "plugin" && source.id === "templater-obsidian")
        ? app.plugins.plugins[source.id].settings.templates_folder
        : null;
    return (
        <div className="template-source">
            <Badge>{source.type}</Badge>
            <span className="name">{name}</span>
            {path? <code className="path">{path}</code> : <></>}
            <span className="id">{source.id}</span>
        </div>
    )
}

function TemplateBasename({ templateInfo }) {
    const ref = useRef();
    useEffect(() => {
        if (ref.current) {
            ref.current.parentElement.parentElement
                .onclick = () => new TemplateDetailModal(templateInfo).open()
        }
    }, [ref.current])
    return (
        <div ref={ref}>
            {templateInfo.file.basename}
        </div>
    )
}

function TemplateVersion({ templateInfo }) {
    return (
        <div className="version">{
            (templateInfo.version != null)  /* Not null or undefined */
                ? <>
                    <span className="text-faint">Version</span> {templateInfo.version}
                </>
                : <></>
        }</div>
    );
}

function OutdateIndicator({ templateInfo }) {
    const outdatedNotes = templateInfo.notes.outdated;

    // Set tooltip
    const ref = useRef();
    useEffect(() => {
        ref.current && obsidian.setTooltip(ref.current, "Missing updater");
    }, [ref.current]);

    return outdatedNotes.size > 0
        ? <div ref={ref} className="outdated-indicator">
            <dc.Icon icon="alert-triangle" />
            {outdatedNotes.size}
        </div>
        : <></>
}

function UpdateIndicator({ templateInfo }) {
    const updatableNotes = templateInfo.notes.updatable;

    // Set tooltip
    const ref = useRef();
    useEffect(() => {
        ref.current && obsidian.setTooltip(ref.current, "Update available");
    }, [ref.current]);

    return updatableNotes.size > 0
        ? <div ref={ref} className="updatable-indicator">
            <dc.Icon icon="arrow-up-circle" />
            {updatableNotes.size}
        </div>
        : <></>
}

function NoteCount({ templateInfo }) {
    return (
        <div className="note-count">{
            templateInfo.notes.length
                ? <>
                    {templateInfo.notes.length} <span className="text-faint">Notes</span>
                </>
                : <></>
        }</div>
    );
}

function useTemplateInfo() {
    const notes = dc.useQuery(`@page and exists("${FM_TEMPLATE_NAME}")`);
    const [templateInfos, setTemplateInfos] = useState([]);

    function setEqual(set1: Set<object>, set2: Set<object>) {
        return set1.size === set2.size
            && Array.from(set1).every((i) => set2.has(i));
    }

    const userTemplates = Templates.getUserTemplates();
    const allTemplates = userTemplates
        .union(Templates.getParsers())
        .union(Templates.getComposers());

    const userTemplatesRef = useRef(userTemplates);
    const allTemplatesRef = useRef(allTemplates);
    if (!setEqual(userTemplates, userTemplatesRef.current))
        userTemplatesRef.current = userTemplates;
    if (!setEqual(allTemplates, allTemplatesRef.current))
        allTemplatesRef.current = allTemplates;

    const revisionSum = Array.from(userTemplates).reduce((acc, templateInfo) => {
        return acc + (datacore.page(templateInfo.file.path)?.$revision ?? -1);
    }, 0);

    // Get templates and category them by status
    useEffect(async () => {
        const templates = await Promise.all(
            Array.from(userTemplates).map(async (templateInfo: TemplateInfo) => {
                // Get template version and excerpt
                const script = Script.get(templateInfo.file);
                templateInfo.version = await script.getVersion();
                templateInfo.excerpt = await script.getExcerpt();

                // Get notes, updatable notes, and outdated notes
                templateInfo.existingVersions = new Set();
                templateInfo.updatableVersions = new Set();
                templateInfo.notes = notes.filter(
                    note => note.field(FM_TEMPLATE_NAME).value.path === templateInfo.file.path
                ) ?? [];
                templateInfo.notes.latest = new Set();
                templateInfo.notes.updatable = new Set();
                templateInfo.notes.outdated = new Set();
                await Promise.all(templateInfo.notes.map(
                    async (note: _MarkdownPage) => {
                        const file = app.vault.getFileByPath(note.$path);
                        const version = note.field(FM_TEMPLATE_VERSION).value;
                        templateInfo.existingVersions.add(version);
                        if (version >= templateInfo.version) {
                            templateInfo.notes.latest.add(note);
                        }
                        else if (templateInfo.updatableVersions.has(version)) {
                            templateInfo.notes.updatable.add(note);
                        }
                        else if (
                            (await Templates.tryUpdate(file, templateInfo.version)).success
                        ) {
                            templateInfo.notes.updatable.add(note);
                            templateInfo.updatableVersions.add(version);
                        } else {
                            templateInfo.notes.outdated.add(note);
                        }
                    }
                ));
                return templateInfo;
            })
        );
        setTemplateInfos(templates);
    }, [
        notes,
        userTemplatesRef.current,
        allTemplatesRef.current,
        revisionSum,
    ]);

    return templateInfos;
}

/**
 * Overview of user templates, lists information:
 * - Notes of each template
 * - Current version
 * - Updatable and outdate indicators
 */
function TemplatesOverview() {
    const templateInfos = useTemplateInfo();
    const groupedTemplateInfo = dc.useArray(
            templateInfos,
            array => array.groupBy(template => template.source)
        );

    const ROWS = groupedTemplateInfo;
    const COLUMNS = [
        {
            id: "basename",
            value: row => <TemplateBasename templateInfo={row} />
        },
        {
            id: "version",
            value: row => <TemplateVersion templateInfo={row} />
        },
        {
            id: "outdate-indicator",
            value: row => <OutdateIndicator templateInfo={row} />
        },
        {
            id: "update-indicator",
            value: row => <UpdateIndicator templateInfo={row} />
        },
        {
            id: "count",
            value: row => <NoteCount templateInfo={row} />,
        }
    ];

    return (
        <div className="evergarden templates">
            <div className="header">
                <div className="title">Templates</div>
                <ClickableIcon
                    className="settings"
                    icon="settings"
                    onClick={() => Templates.openSettings()}
                    label="Settings"
                />
            </div>
            <dc.Table
                rows={ROWS}
                columns={COLUMNS}
                groupings={key => <TemplateSource source={key} />}
            />
        </div>
    )
}

class TemplateDetailModal extends obsidian.Modal {
    constructor(templateInfo) {
        super(app);
        this.setTitle("Template");
        dc.render(TemplateDetail, { templateInfo }, this.contentEl);
    }

    onClose() {
        // Unmount components
        dc.render(null, {}, this.contentEl);
    }
}

function NoteRow({
    note,
    templateInfo
} : {note: _MarkdownPage, templateInfo: TemplateInfo }) {
    const outdated = templateInfo.notes.outdated.has(note);
    const latest = templateInfo.notes.latest.has(note);
    return (
        <SelfHandledInternalLink link={note.$link} className="note">
            <span className="title">{note.$name}</span>
            <span className="version">
                <span className="text-faint">
                    Version
                </span> {
                    note.field(FM_TEMPLATE_VERSION).value
                }
            </span>
            <ClickableIcon
                className="update-note"
                icon={latest
                    ? "circle-check-big"
                    : outdated
                        ? "x"
                        : "arrow-big-up-dash"
                }
                disabled={latest || outdated}
                label={latest
                    ? "Up to date"
                    : outdated
                        ? "Missing updater"
                        : "Update"
                }
                onMouseOver={e => e.stopPropagation()}
                onClick={e => {
                    e.stopPropagation();
                    Templates.update(app.vault.getFileByPath(note.$path));
                }}
            />
        </SelfHandledInternalLink>
    )
};

function NoteList({ templateInfo }) {
    templateInfo.notes.sort((a, b) => {
        if (a.$path > b.$path)
            return 1;
        else if (a.$path < b.$path)
            return -1;
        return 0;
    });
    return <div className="note-list">
        <dc.List
            rows={templateInfo.notes}
            paging={50}
            scrollOnPaging={false}
            type="block"
            renderer={note => <NoteRow note={note} templateInfo={templateInfo} />}
        />
    </div>
}

function TemplateProgress(
    { latest, updatable, outdated }
    : { latest: number, updatable: number, outdated: number }
) {
    const total = latest + updatable + outdated;
    const legends = {
        latest: "Up to date",
        updatable: "Update available",
        outdated: "Outdated",
    }
    const progressItems = [];
    const progressLegends = [];
    for (const [key, value] of Object.entries({ latest, updatable, outdated })) {
        if (value) {
            progressItems.push(
                <div
                    className={`progress-item ${key}`}
                    style={{ width: `${(value/total)*100}%` }}
                />
            );
            progressLegends.push(
                <li className={`legend ${key}`}>
                    <span className="label">
                        {legends[key]}
                    </span> {value}
                </li>
            );
        }
    }
    return (
        (latest || updatable || outdated)
        ? <div className="template-progress">
            <div className="progress">
                {progressItems}
            </div>
            <ul className="progress-legend">
                {progressLegends}
            </ul>
        </div>
        : <></>
    )
}

function OpenTemplateButton({ templateInfo }) {
    return (
        <Button
            className="open-template"
            onClick={() => {
                switch (Templates.getOpenTemplateApp()) {
                    case "vscode":
                        window.open(
                            `vscode://file/${
                                app.vault.adapter.getBasePath()
                            }/${
                                templateInfo.file.path
                            }`
                        );
                        break;
                    case "obsidian":
                        app.workspace.openLinkText(
                            templateInfo.file.path,
                            "",
                            true
                        );
                        break;
                }
            }}
        >
            Open template
        </Button>
    )
}

class ViewUpdatersModal extends obsidian.Modal {
    constructor(templateInfo: TemplateInfo) {
        super(app);
        // this.setTitle("Template updaters");
        this.modalEl.addClass("mod-form", "markdown-rendered");

        const getUpdaters = (type: "parse" | "compose") => {
            const updaterSet = type === "parse"
                ? Templates.getParsers()
                : type === "compose"
                    ? Templates.getComposers()
                    : null;
            if (!updaterSet) return;

            const updaters: Array<{
                version: number,
                exist: boolean,
                // link: typeof dc.fileLink(),
            }> = [];
            Array.from(updaterSet)
                .filter(t => t.file.basename.startsWith(
                    `${templateInfo.file.basename}.${type}.`
                ))
                ?.forEach(t => updaters.push({
                    version: Number(t.file.basename.match(
                        new RegExp(String.raw`\.${type}\.(\d+)$`)
                    )[1]),
                    exist: true,
                    link: dc.fileLink(t.file.path),
                }));
            
            // Versions with existing note, but missing updater
            templateInfo.existingVersions.forEach((version: number) => {
                if (updaters.some(u => u.version === version)) return;
                updaters.push({
                    version,
                    exist: false,
                    link: dc.fileLink(templateInfo.file.path.replace(
                        /\.md$/,
                        `.${type}.${version}.md`
                    )),
                })
            });

            // Latest verison of the template
            if (type === "compose"
                && !updaters.some(u => u.version === templateInfo.version)
            ) {
                updaters.push({
                    version: templateInfo.version,
                    exist: false,
                    link: dc.fileLink(templateInfo.file.path.replace(
                        /\.md$/,
                        `.compose.${templateInfo.version}.md`
                    )),
                });
            }

            updaters.sort((a, b) => a.version - b.version);
            return updaters;
        }

        new obsidian.Setting(this.contentEl).setName("Parser templates").setHeading();
        dc.render(
            UpdaterTemplates,
            { updaters: getUpdaters("parse")},
            this.contentEl.createDiv("setting-item"),
        );

        new obsidian.Setting(this.contentEl).setName("Composer templates").setHeading();
        dc.render(
            UpdaterTemplates,
            { updaters: getUpdaters("compose")},
            this.contentEl.createDiv("setting-item"),
        );
    }
}

function UpdaterTemplates({ updaters }) {
    return (
        <List className="updater-templates">
        {
            updaters.map(updater => (
                <ListItem clickable={true}>
                    <SelfHandledInternalLink
                        link={updater.link}
                        className="updater-template"
                    >
                        {updater.link.displayOrDefault()}
                        {
                            !updater.exist &&
                            // <dc.Icon icon="alert-triangle" className="missing" />
                            <span className="missing">Missing</span>
                        }
                    </SelfHandledInternalLink>
                </ListItem>
            ))
        }
        </List>
    )
}

function ViewUpdatersButton({ templateInfo }) {
    return (
        <Button
            className="view-parser"
            onclick={() => new ViewUpdatersModal(templateInfo).open()}
        >
            View template updaters
        </Button>
    )
}

function UpdateAllButton({ templateInfo }) {
    const [isUpdating, setIsUpdating] = useState(false);
    return (
        <Button
            mod="cta"
            className="update-all"
            disabled={!templateInfo.notes.updatable.size}
            isLoading={isUpdating}
            onClick={async () => {
                let updateNotice = new obsidian.Notice("", 0);
                let amount = templateInfo.notes.updatable.size;
                let count = 0;
                updateNotice.noticeEl.addClass("is-loading");
                setIsUpdating(true);
                for (const note of templateInfo.notes.updatable) {
                    count += 1;
                    updateNotice.setMessage(
                        `[Package] evergarden-templates\n\n` +
                        `Updating notes (${count}/${amount})\n` +
                        `Template: ${templateInfo.file.basename}\n` +
                        `File: ${note.$name}.${note.$extension}`
                    );
                    await Templates.update(app.vault.getFileByPath(note.$path));
                }
                updateNotice.noticeEl.removeClass("is-loading");
                updateNotice.noticeEl.addClass("mod-success");
                setIsUpdating(false);
                setTimeout(() => { updateNotice.hide() }, 4000);
                new obsidian.Notice(
                    `[Package] evergarden-templates\n` +
                    `${amount} notes updated to latest version of template ${templateInfo.file.basename}`
                );
            }}
        >
            Update all
        </Button>
    )
}

/**
 * Show details of a single template
 * - Numbers of updatable and outdated notes
 * - Notes generated by this template
 */
function TemplateDetail({ templateInfo }) {
    const summary = <div className="summary">
        {templateInfo.notes.length} notes in total
    </div>

    return (
        <div className="evergarden template-detail markdown-rendered">
            <div className="name">{templateInfo.file.basename}</div>
            <div className="excerpt">{templateInfo.excerpt}</div>
            {summary}
            <TemplateProgress
                latest={templateInfo.notes.latest.size}
                updatable={templateInfo.notes.updatable.size}
                outdated={templateInfo.notes.outdated.size}
            />
            <div className="actions">
                <OpenTemplateButton templateInfo={templateInfo} />
                <ViewUpdatersButton templateInfo={templateInfo} />
                <UpdateAllButton templateInfo={templateInfo} />
            </div>
            <NoteList templateInfo={templateInfo} />
        </div>
    )
}

return {
    TemplatesOverview,

    // Export to make it available to dc.render
    TemplateDetail,
    UpdaterTemplates,
};