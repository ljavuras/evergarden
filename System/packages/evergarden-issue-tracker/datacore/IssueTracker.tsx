/**
 * @author Ljavuras <ljavuras.py@gmail.com>
 */

const DEFAULT_QUERY = "is:open ";
const ISSUES_FOLDER = "issues";
const ISSUES_TEMPLATE = "note.project.issue"

const { getIcon, displayTooltip, Modal } = await dc.require("obsidian");
const { app, useRef, useEffect, useState, useMemo } = dc;
const {
    Pill,
    Button,
    Badge,
    ClickableIcon,
} = await dc.require("evergarden-design-system", "Primitive");
const { combineClasses } = await dc.require("evergarden-design-system", "utils");
const { Templater } = VPS.require("violet-templater");
const { IssueTracker: IssueTrackerCJS } = VPS.require("evergarden-issue-tracker");

class CreateIssueModal extends Modal {
    constructor() {
        super(app);
        this.setTitle("Create new issue");
        dc.render(CreateIssue, {
            closeModal: () => this.close(),
        }, this.contentEl);
    }

    onClose() {
        dc.render(null, {}, this.contentEl);
    }
}

function CreateIssue({ closeModal }) {
    const currentFolder = useCurrentFolder();
    const titleRef = useRef();
    const labelsRef = useRef();
    const contentRef = useRef();
    const allIssues = useAllIssues();
    const no = useMemo(
        () => Math.max(...allIssues.map(i => i.value("issue/no"))) + 1,
        [allIssues]
    );

    const submit = async () => {
        const title = titleRef.current.value;
        const basename = title.replaceAll(/[*"\\/<>:|?#^[\]]/g, " ");
        IssueTrackerCJS.setIssueInfo({
            no,
            title,
            labels: labelsRef.current.value
                .match(/"[^"]+"|'[^']+'|`[^`]+`|\S+/g)
                .map(s => (s[0] === s.at(-1) && [`"`, "'", "`"].includes(s[0]))
                    ? s.slice(1, -1)
                    : s
                ),
            content: contentRef.current.value,
        });
        const file = await Templater.createNewFileFromTemplate(
            ISSUES_FOLDER
                ? `${currentFolder}/${ISSUES_FOLDER}/${basename}.md`
                : `${currentFolder}/${basename}.md`,
            ISSUES_TEMPLATE
        );

        if (file) await app.workspace.getLeaf(true).openFile(file);

        closeModal();
    }

    return <div className="evergarden create-issue">
        <input type="text" ref={titleRef} placeholder="Title" />
        <input type="text" ref={labelsRef} placeholder="Labels" />
        <textarea
            ref={contentRef}
            className="issue-content"
            placeholder="Issue description..."
        />
        <div className="actions">
            <Button onClick={closeModal}>Cancel</Button>
            <Button mod="cta" onClick={submit}>Create</Button>
        </div>
    </div>
}

function Hero() {
    return <div class="hero">
        <h1>Issues</h1>
        <Button
            mod="cta"
            onClick={() => new CreateIssueModal().open()}
        >New issue</Button>
    </div>
}

const FIELDS = ["is", "status", "label"] as const;
type Field = (typeof FIELDS)[number];
function isField(value: unknown): value is Field {
    return typeof value === "string"
        && (FIELDS as readonly string[]).includes(value);
}

type Token =
    | { raw: string, type: "LPAREN" | "RPAREN", }
    | { raw: string, type: "AND" | "OR" | "NOT", }
    | { raw: string, type: "TEXT", value: string, }
    | { raw: string, type: "FIELD", field: Field, value: string, }
    | { raw: "end of string", type: "EOS", }

function tokenize(input: string): Token[] {
    const tokens: Token[] = [];
    const splits = input.match(
        /\(|\)|-|".*?(?<!\\)"|'.*?(?<!\\)'|`.*?(?<!\\)`|(?:\\.|[\S&&[^\(\)]])*?(?<!\\):(?:".*?(?<!\\)"|'.*?(?<!\\)'|`.*?(?<!\\)`)|(?:\\.|[\S&&[^\(\)]])+/giv
    );

    function removeEsc(s: string) {
        return s.replaceAll(/\\(.)/g, "$1");
    }

    splits?.forEach(s => {
        if (s === "(") {
            tokens.push({ type: "LPAREN", raw: "(" });
        } else if (s === ")") {
            tokens.push({ type: "RPAREN", raw: ")" });
        } else if (/^(".*"|'.*'|`.*`)$/.test(s)) {
            tokens.push({
                type: "TEXT",
                raw: s,
                value: removeEsc(s.slice(1, -1))
            });
        } else if (/^(and|or|not|-)$/i.test(s)) {
            if (s === "-") {
                tokens.push({ type: "NOT", raw: s });
            } else {
                tokens.push({ type: s.toUpperCase(), raw: s });
            }
        } else {
            const match = s.match(/^(?<field>.*?)(?<!\\):(?<value>.+)$/);
            if (match) {
                const field = removeEsc(match.groups.field);
                const value = removeEsc(match.groups.value);
                if (!isField(field)) {
                    throw new Error("Unrecognized field name " + field);
                }
                tokens.push({
                    type: "FIELD",
                    raw: s,
                    field: field,
                    value: /^(".*"|'.*'|`.*`)$/.test(value)
                        ? value.slice(1, -1)
                        : value,
                })
            } else {
                tokens.push({ type: "TEXT", raw: s, value: removeEsc(s) });
            }
        }
    });
    tokens.push({ type: "EOS", raw: "end of string" });
    return tokens;
}

type Op = "AND" | "OR" | "NOT";
type Query =
    | { type: "QUERY", field: Field | "text", value: string }
    | { type: "OP", op: Op , children: Query[] }

function bindingPower(op: Op): { left: number, right: number } {
    const powers: Record<Op, { left: number, right: number }> = {
        "NOT": { left: 0, right: 4 },
        "AND": { left: 1, right: 2 },
        "OR": { left: 1, right: 2 },
    };
    return powers[op];
}

/**
 * Pratt parsing
 * @param bp - Binding power
 */
function parseQuery(
    lexer: { next: () => Token, peek: () => Token},
    bp: number
): Query {
    let lhs: Query;
    let next = lexer.next();
    if (next.type === "LPAREN") {
        lhs = parseQuery(lexer, 0);
        next = lexer.next()
        if (next.type !== "RPAREN")
            throw new Error("Expecting ')', but received: " + next.raw);
    }
    else if (next.type === "NOT") {
        lhs = {
            type: "OP",
            op: "NOT",
            children: [parseQuery(lexer, bindingPower("NOT").right)]
        };
    }
    else if (["TEXT", "FIELD"].includes(next.type)) {
        lhs = next.type === "FIELD"
            ? { type: "QUERY", field: next.field, value: next.value }
            : { type: "QUERY", field: "text", value: next.value };
    }
    else { throw new Error(`Unexpected token: ` + next.raw); }

    while (true) {
        next = lexer.peek();
        if (["RPAREN", "EOS"].includes(next.type)) break;

        if (["AND", "OR"].includes(next.type)) {
            if (bindingPower(next.type).left < bp) break;
            lexer.next();
            lhs = {
                type: "OP",
                op: next.type,
                children: [lhs, parseQuery(lexer, bindingPower(next.type).right)],
            };
        } else if (["NOT", "LPAREN", "FIELD", "TEXT"].includes(next.type)) {
            if (bindingPower("AND").left < bp) break;
            lhs = {
                type: "OP",
                op: "AND",
                children: [lhs, parseQuery(lexer, bindingPower("AND").right)],
            };
        } else { throw new Error(`Unexpected token: ` + next.raw); }
    }
    return lhs;
}

function parseRawQuery(rawQuery: string) {
    if (!rawQuery) return null;
    const tokens = tokenize(rawQuery)
    let i = 0;
    const query = parseQuery({
        next: function() {
            i++;
            return tokens[i - 1];
        },
        peek: function () {
            return tokens[i];
        }
    }, 0);
    function flattenQuery(query: Query) {
        if (query.type !== "OP") return;
        if (["AND", "OR"].includes(query.op)) {
            query.children.forEach(q => flattenQuery(q));
            for (let i = query.children.length - 1; i >= 0; i--) {
                const child = query.children[i];
                if (child.op !== query.op) continue;
                query.children.push(...child.children);
                query.children.splice(i, 1);
            }
        }
    }
    flattenQuery(query);
    return query;
}

function useQuery(initRawQuery: string) {
    const [rawQuery, setRawQuery] = useState<string>(initRawQuery);
    const [query, setQuery] = useState<Query | null>(null);
    const [error, setError] = useState<Error | null>(null);

    function submitQuery(text: string) {
        setRawQuery(text);
        try {
            setQuery(parseRawQuery(text));
        } catch (e) {
            setError(e);
        }
    }

    useEffect(() => submitQuery(rawQuery), []);
    
    return {
        rawQuery,
        query,
        setQuery: (text: string, submit: boolean) => {
            if (submit) submitQuery(text);
            else setRawQuery(text);
        },
        toggleLabel: (label: string) => {
            const labelRegex = new RegExp(String.raw`\s*label:(${label}|\`${label}\`|"${label}"|'${label}')\s*`, "gi");
            if (labelRegex.test(rawQuery)) {
                submitQuery(rawQuery.replaceAll(labelRegex, " ").trim());
            } else {
                const labelString = "label:" + (
                    label.includes(" ")? `"${label}"` : label
                );
                submitQuery(rawQuery
                    + (rawQuery.endsWith(" ")? "" : " ")
                    + labelString
                );
            }
        },
        error,
        resetError: () => setError(null),
    }
}

function StatusIcon({ status } : { status: "open" | "closed" }) {
    const ref = useRef(null);
    useEffect(() => {
        const container = ref.current;
        const icon = getIcon(status === "open"? "circle-dot" : "check-circle");
        container?.appendChild(icon);
    }, []);
    return <div ref={ref} className={"issue-" + status} />
}

function Issue({ issue, toggleLabel } : {
    issue: MarkdownPage,
    toggleLabel: (label: string) => void,
}) {
    return (
        <div>
            <div className="issue-title">
                <dc.Link link={issue.$link} />
                {issue.value("issue/labels")?.map(
                    label => <Pill
                        className="issue-label"
                        label={label}
                        onClick={() => toggleLabel(label)}
                    >
                        {label}
                    </Pill>
                )}
            </div>
            <div className="issue-subtitle">
                #{issue.value("issue/no")} opened on {issue.value("created").toFormat("yyyy/LL/dd, HH:mm")}
            </div>
        </div>
    )
}

function QueryBar({ className, rawQuery, setQuery, error, resetError } : {
    className: string,
    rawQuery: string,
    inputRef: RefObject<HTMLInputElement>,
    setQuery: (text: string, submit: boolean) => void,
    error: Error | null,
    resetError: () => void,
}) {
    const ref = useRef(null);

    if (error) {
        console.error(error);
        displayTooltip(ref.current, error.message, {
            classes: ["mod-error", "mod-wide"],
        });
    }

    return <div className="query-bar">
        <input
            type="text"
            ref={ref}
            className={combineClasses("query", error? "error" : "")}
            placeholder="Search issues"
            value={rawQuery}
            onChange={e => {
                resetError();
                setQuery(e.target.value, false);
            }}
            onKeyDown={e => {
                if (e.key === "Enter") setQuery(e.target.value, true);
            }}
        />
        <div className="buttons">
            <ClickableIcon
                icon="x"
                label="Clear query"
                onClick={() => setQuery("", true)}
            />
            <ClickableIcon
                icon="search"
                label="Search query"
                onClick={() => setQuery(rawQuery, true)}
            />
        </div>
    </div>
}

async function matchQuery(
    issue: MarkdownPage,
    query: Query | null,
    ignoreStatus: boolean = false,
): boolean {
    if (!query) return true;
    if (query.type === "OP") {
        const matches = await Promise.all(
            query.children.map(q => matchQuery(issue, q, ignoreStatus))
        );
        if (query.op === "AND") {
            return query.children.every((q, i) => matches[i]);
        } else if (query.op === "OR") {
            return query.children.some((q, i) => matches[i]);
        } else if (query.op === "NOT") {
            return !matches[0];
        } else { throw new Error("Unknown operator: " + query.op); }
    }
    function evalStatus(): boolean {
        return ignoreStatus || issue.value("issue/status") === query.value;
    }
    if (query.field === "is") {
        return evalStatus();
    }
    else if (query.field === "status") {
        return evalStatus();
    }
    else if (query.field === "label") {
        return issue.value("issue/labels")?.includes(query.value);
    }
    else if (query.field === "text") {
        const term = query.value.toLocaleLowerCase();
        return issue.$name.toLowerCase().includes(term)
            || issue.value("title")?.toLowerCase().includes(term)
            || (await app.vault.cachedRead(
                app.vault.getFileByPath(issue.$path)
            ))?.toLowerCase().includes(term);
    }
    else { throw new Error("Unrecognized field: " + query.field); }
}

type DisplayState = "query" | "open" | "closed";

function useCurrentFolder() {
    return dc.useCurrentPath().split("/").slice(0,-1).join("/");
}

function useAllIssues(): MarkdownPage[] {
    const folderPath = useCurrentFolder();
    return dc.useQuery(`@page and path("${folderPath}") and #note/issue`);
}

function useIssues(query: Query | null) {
    const allIssues: MarkdownPage[] = dc.useArray(
        useAllIssues(),
        array => array.sort(issue => issue.value("issue/no"), "desc"),
    );
    const [issues, setIssues] = useState(allIssues);
    const [queriedIssues, setQueriedIssues] = useState<MarkdownPage[]>([]);
    // Queried but ignored status filter
    const [openIssues, setOpenIssues] = useState<MarkdownPage[]>([]);
    const [closedIssues, setClosedIssues] = useState<MarkdownPage[]>([]);
    const [display, setDisplay] = useState<DisplayState>("query");

    useEffect(() => {
        Promise.all(allIssues.map(i => matchQuery(i, query)))
            .then((matches) => {
                setIssues(allIssues.filter((v, i) => matches[i]));
                setQueriedIssues(allIssues.filter((v, i) => matches[i]));
            });
        Promise.all(allIssues.map(i => matchQuery(i, query, true)))
            .then((matches) => {
                const allStatusIssues = allIssues.filter((v, i) => matches[i]);
                setOpenIssues(allStatusIssues.filter(
                    i => i.value("issue/status") === "open"
                ));
                setClosedIssues(allStatusIssues.filter(
                    i => i.value("issue/status") === "closed"
                ));
            });
    }, [allIssues, query]);

    useEffect(() => {
        setIssues(({
            open: openIssues,
            closed: closedIssues,
            query: queriedIssues,
        })[display]);
    }, [queriedIssues, openIssues, closedIssues, display]);

    function toggleDisplay(mode: "open" | "closed" | "query") {
        setDisplay(mode === display? "query" : mode);
    }

    const lastNo = useMemo(
        () => Math.max(allIssues.map(i => i.value("issue/no"))),
        [allIssues]
    );

    return {
        issues,
        display,
        toggleDisplay,
        stats: { open: openIssues.length, closed: closedIssues.length},
        lastNo,
    }
}

const initialQuery = DEFAULT_QUERY;

function IssueTracker() {
    const {
        rawQuery, query, setQuery, toggleLabel, error, resetError
    } = useQuery(initialQuery);
    const { issues, display, toggleDisplay, stats } = useIssues(query);

    return <div className="evergarden issue-tracker">
        <Hero />
        <QueryBar
            rawQuery={rawQuery}
            setQuery={(query, submit) => {
                setQuery(query, submit);
                if (submit) toggleDisplay("query");
            }}
            error={error}
            resetError={resetError}
        />
        <div className={`query-toolbar display-${display}`}>
            <Button
                className="status-override open"
                variant="text"
                onClick={() => toggleDisplay("open")}
            >
                Open
                <Badge>{stats.open}</Badge>
            </Button>
            <Button
                className="status-override closed"
                variant="text"
                onClick={() => toggleDisplay("closed")}
            >
                Closed
                <Badge>{stats.closed}</Badge>
            </Button>
        </div>
        {issues.length
            ? <dc.Table
                rows={issues}
                columns={[
                    {
                        id: "status",
                        value: (row) => <StatusIcon
                            status={row.value("issue/status")}
                        />
                    },
                    {
                        id: "issue",
                        value: (row) => <Issue
                            issue={row}
                            toggleLabel={toggleLabel}
                        />
                    },
                ]}
                paging={20}
                scrollOnPaging={true}
            />
            : <div className="no-results">
                <dc.Icon icon="search" />
                No results matched your search
            </div>
        }
        
    </div>
}

return {
    IssueTracker,
    
    // For dc.render to find script path
    CreateIssue,
};