/**
 * Journal entries about a period of time with timestamp
 * 
 * @author Ljavuras <ljavuras.py@gmail.com>
 */

import type { MarkdownPage } from "datacore";
import type { TFile } from "obsidian";
import type { ComponentChildren } from "preact";

const { obsidian } = await cJS();
const { Templater } = VPS.require("violet-templater");
const {
    app,
    luxon,
    useEffect,
    useState,
    useRef,
    useMemo,
} = dc;
const { DateTime, Duration } = luxon;
const {
    ClickableIcon,
    InternalLink,
} = await dc.require("evergarden-design-system", "Primitive");
const { combineClasses } = await dc.require("evergarden-design-system", "utils");

class EntryNote {
    period?: string;

    constructor(
        public path: string,
        private created: DateTime,
        public root: TFile,
    ) {
        if (/\d{4}-\d\d-\d\d/.test(root.basename)
            && DateTime.fromISO(root.basename).isValid
        ) {
            this.period = root.basename;
        }
    }

    timeLabel() {
        const diff = this.created.diff(DateTime.fromISO(this.period));
        return this.period
            ? diff.toFormat("hh:mm")
            : this.created.toFormat("yyyy/LL/dd HH:mm");
    }

    get file() : obsidian.TFile {
        return app.vault.getFileByPath(this.path);
    }

    get hasPeriod() : boolean {
        return !!this.period;
    }

    async setTime({hours, minutes} : {hours: number, minutes: number}) {
        const period = this.period
            ? DateTime.fromISO(this.period)
            : this.created.startOf('day');
        const duration = Duration.fromObject({ hours, minutes });
        const newTime = period.plus(duration);
        let basename = newTime;
        while (app.metadataCache.getFirstLinkpathDest(
            basename.toFormat("yyyy-LLdd-HHmm'.md'"), ""
        )) {
            basename = basename.plus({ minutes: 1 });
        }
        await app.fileManager.processFrontMatter(
            this.file,
            (fm) => {
                fm.created = newTime.toISO();
                if (duration - Duration.fromObject({days: 1}) >= 0) {
                    fm['periodic/period'] = period.toFormat("yyyy-LL-dd");
                } else {
                    delete fm['periodic/period'];
                }
            }
        );
        await app.fileManager.renameFile(
            this.file,
            basename.toFormat("yyyy-LLdd-HHmm'.md'")
        );
    }

    trash() {
        app.vault.trash(
            app.vault.getFileByPath(this.path),
            true
        );
    }
}

function useComments(path: string, root?: TFile) {
    if (!path) return [];
    const query = `@page and #note/entry and $row["entry/reply-to"] = [[${path}]]`
    const pages = dc.useQuery(query)
        .sort((a, b) => a.value("created") - b.value("created"));
    let rootFile = root ?? app.vault.getFileByPath(path);
    if (!root) {
        while (true) {
            const parentLink = app.metadataCache.getFileCache(rootFile)
                .frontmatterLinks?.find(prop => prop.key === "entry/reply-to")
                ?.link;
            if (!parentLink) break;
            rootFile = app.metadataCache.getFirstLinkpathDest(
                parentLink,
                rootFile.path
            );
        }
    }

    return useMemo(
        () => pages.map(p => new EntryNote(
            p.$path,
            p.value("created"),
            rootFile
        )),
        pages.map(p => p.$revision)
    );
}

function useParents(path: string) {
    const parents: MarkdownPage[] = [];
    let currentFile: TFile, parentFile: TFile;
    do {
        currentFile = parentFile ?? app.vault.getFileByPath(path);
        const parentLink = app.metadataCache.getFileCache(currentFile).frontmatterLinks
            ?.find(property => property.key === "entry/reply-to")?.link;
        if (!parentLink) break;
        parentFile = app.metadataCache.getFirstLinkpathDest(
            parentLink,
            currentFile.path
        );
        if (parentFile) parents.push(datacore.page(parentFile.path));
    } while (parentFile);

    return useMemo(
        () => parents.map(p => new EntryNote(
            p.$path,
            p.value("created"),
            currentFile
        )),
        parents.map(p => p.$revision)
    );
}

function EditEntry({ className, entry, content="", onFinish }) {
    const ref = useRef<HTMLTextAreaElement>(null);
    return (
        <textarea
            className={className}
            placeholder="Edit entry"
            ref={ref}
            value={ref.current?.value ?? content}
            onKeyDown={async (e) => {
                if (e.key === "Escape") {
                    e.preventDefault();
                    onFinish();
                    return;
                }
                if (!(e.key === "Enter" && !e.shiftKey)) return;
                e.preventDefault();
                await app.vault.process(
                    entry.file,
                    (content) => {
                        const frontmatter = content.slice(
                            0,
                            obsidian.getFrontMatterInfo(content).contentStart
                        );
                        return frontmatter + ref.current.value;
                    }
                );
                onFinish();
            }}
        />
    )
}

function Entry({ entry, isInteractive=true, children, className } : {
    entry: EntryNote,
    isInteractive: boolean,
    children: ComponentChildren,
    className: string,
}) {
    const page = dc.useFile(entry.path) as MarkdownPage;
    const [content, setContent] = useState("");
    const [isEdit, setIsEdit] = useState(false);
    const moreRef = useRef(null);
    const comments = useComments(entry.path, entry.root);
    const [replyInput, setReplyInput] = useState(<></>);
    const [isEditTime, setIsEditTime] = useState(false);
    const timeRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isEditTime) timeRef.current.focus();
    }, [isEditTime]);

    useEffect(() => {(async () => {
        const contentLineStart = page.$sections[0].$blocks[0].$type === "yaml"
            ? page.$sections[0].$blocks[0].$position.end
            : 0;
        setContent(
            (await app.vault.cachedRead(entry.file))
            .split("\n").slice(contentLineStart).join("\n")
        )
    })();}, [page.$revision])

    const bottomBar = (
        <div class="bottom-bar">
            <div ref={moreRef}>
                <ClickableIcon
                    label="More"
                    className="more-action"
                    icon="more-vertical"
                    onClick={() => {
                        const menu = new obsidian.Menu();
                        menu
                        .addItem((item) => {
                            item.setIcon("pen").setTitle("Edit")
                                .onClick(() => setIsEdit(true));
                        })
                        .addItem((item) => {
                            item.setIcon("copy").setTitle("Copy link")
                                .onClick(() => {
                                    navigator.clipboard.writeText(`[[${entry.file.basename}]]`);
                                    new obsidian.Notice("Copied to clipboard");
                                });
                        })
                        .addItem((item) => {
                            item.setIcon("trash-2").setTitle("Delete")
                                .onClick(async () => {
                                    if (await app.fileManager.promptForDeletion(entry.file)) {
                                        await app.fileManager.trashFile(entry.file);
                                    }
                                })
                        })
                        .onHide(() => menu.unload());
                        const rect = moreRef.current.getBoundingClientRect();
                        menu.showAtPosition({
                            left: true,
                            x: rect.right,
                            y: rect.bottom,
                        })
                    }}
                />
            </div>
            <ClickableIcon
                icon="reply"
                label="Reply"
                onClick={() => {
                    setReplyInput(replyInput?.type.name === "EntryInput"
                        ? <></>
                        : <EntryInput
                            placeholder="Reply"
                            onSubmit={async (content) => {
                                await createEntry(content, entry.file);
                                setReplyInput(<></>);
                            }}
                        />
                    );
                }}
            />
            <InternalLink link={dc.fileLink(entry.path)}>
                <ClickableIcon icon="arrow-up-right" />
            </InternalLink>
        </div>
    );
    return (
        <div className={combineClasses("evergarden entry", className)}>
            <div class="top-bar">
                <div class="time-label">{
                    isEditTime && entry.hasPeriod
                    ? <input
                        ref={timeRef}
                        type="text"
                        value={entry.timeLabel().replace(":", "")}
                        onFocus={event => event.target.select()}
                        onBlur={() => setIsEditTime(false)}
                        onKeyPress={(event) => {
                            if(!/\d/.test(event.key)) {
                                event.preventDefault();
                            }
                        }}
                        onChange={(event) => {
                            const value = event.target.value
                            if (value.length !== 4) return;
                            let [hours, minutes] = value.match(/\d\d/g);
                            hours = Number(hours);
                            minutes = Number(minutes);
                            entry.setTime({ hours, minutes });
                            event.target.blur();
                        }}
                    />
                    : <span
                        onClick={() => setIsEditTime(true)}>
                        {entry.timeLabel()}
                    </span>
                }</div>
                {isInteractive
                    ? <></>
                    : <div class="right">
                        <InternalLink link={dc.fileLink(entry.path)}>
                            <ClickableIcon icon="arrow-up-right" />
                        </InternalLink>
                    </div>
                }
            </div>
            {isEdit
                ? <EditEntry
                    className="entry-content markdown-rendered"
                    entry={entry}
                    content={content}
                    onFinish={() => setIsEdit(false)}
                />
                : <dc.Markdown
                    className="entry-content markdown-rendered"
                    content={content}
                    inline={false}
                />
            }
            {isInteractive
                ? <>
                    {bottomBar}
                    {comments.map(e => <Entry entry={e} />)}
                    {replyInput}
                </>
                : <>{children}</>
            }
        </div>
    )
}

async function createEntry(
    content: string,
    parent: obsidian.TFile,
) {
    let basenameTimestamp = DateTime.now();
    // Add 1 minute to filename if it already exists
    while (app.metadataCache.getFirstLinkpathDest(
        basenameTimestamp.toFormat("yyyy-LLdd-HHmm'.md'"),
        ""
    )) {
        basenameTimestamp = basenameTimestamp.plus({ minutes: 1});
    }
    const file = await Templater
        .createNewFileFromTemplate(
            basenameTimestamp.toFormat("yyyy-LLdd-HHmm'.md'"),
            "note.entry"
        );
    await app.fileManager.processFrontMatter(file, (fm) => {
        fm['entry/reply-to'] = `[[${
            app.metadataCache.fileToLinktext(parent, file.path)
        }]]`;
    })
    await app.vault.append(file, content);
}

function EntryInput({ placeholder, onSubmit } : {
    placeholder?: string | null,
    onSubmit: (content: string) => Promise<void> | void,
}) {
    const inputRef = useRef();

    // Auto focus on mount
    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    return (
        <div
            class="evergarden entry input"
            onClick={() => inputRef.current?.focus()}
        >
            <textarea
                placeholder={placeholder ?? "New entry"}
                ref={inputRef}
                onKeyDown={async (e) => {
                    // Enter: Submit
                    // Shift+Enter: Next line
                    if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        await onSubmit(inputRef.current.value);
                        inputRef.current.value = "";
                    }
                }}
            />
            <ClickableIcon
                className="create-entry"
                label="New entry"
                icon="plus"
                onClick={async (e) => {
                    e.stopPropagation();
                    await onSubmit(inputRef.current.value);
                    inputRef.current.value = "";
                }}
            />
        </div>
    )
}

function EntryParent({ path } : { path: string }) {
    const parents = useParents(path);
    return useMemo(() => {
        return parents.reduce((accumulator, parent) => {
            return (
                <Entry entry={parent} isInteractive={false} className="parent" >
                    {accumulator}
                </Entry>
            )
        }, <></>);
    }, parents);
}

function Comments({ path } : {
    path: string
}) {
    const entries = useComments(path);
    return (
        <div class="evergarden comments">
            {entries.map(e => <Entry entry={e} />)}
            <EntryInput
                placeholder={path? "Reply" : null}
                onSubmit={async (content) => await createEntry(
                    content,
                    app.vault.getFileByPath(path)
                )}
            />
        </div>
    )
}

return {
    Comments,
    EntryParent,
}