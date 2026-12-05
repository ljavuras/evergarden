/**
 * @author Ljavuras <ljavuras.py@gmail.com>
 */

const { Datacore } = VPS.require("violet-datacore");
dc = Datacore.wrap(dc);

const { Keymap } = await dc.require("obsidian");
const { app, useCallback } = dc;

const { combineClasses } = await dc.require("evergarden-design-system", "utils");

function InternalLink({ link, className, children, ...props }) {
    const path = link.path + (/.+\..+$/.test(link.path)? "" : ".md");
    const unresolved = app.vault.getFileByPath(path)? "" : "is-unresolved";
    return (
        <a
            aria-label={link.displayOrDefault()}
            className={combineClasses("internal-link", unresolved, className)}
            target="_blank"
            rel="noopener"
            data-tooltip-position="top"
            data-href={link.obsidianLink()}
            href={link.obsidianLink()}
            {...props}
        >
            {children ?? link.displayOrDefault()}
        </a>
    )
}

/**
 * Attach internal links' click (navigate to note) and mouseover (show hover
 * preview) event handlers by itself. Use this component when the internal
 * link isn't contained in `MarkdownView`, which attaches the handlers
 * automatically for internal link anchor tags.
 * 
 * {@link https://forum.obsidian.md/t/internal-links-dont-work-in-custom-view/90169/3}
 * {@link https://github.com/mnaoumov/obsidian-dev-utils/blob/6e744dd2b142b6bbf7d9a4f99f3635fa91a2a6b6/src/obsidian/Markdown.ts#L165}
 */
function SelfHandledInternalLink({
    link,
    sourcePath="",
    ...props
}) {
    const clickHandler = useCallback((event: PointerEvent) => {
        const linktext = link.obsidianLink();
        if (!linktext) return;
        app.workspace.openLinkText(
            linktext,
            sourcePath,
            Keymap.isModEvent(event)
        );
    }, [link, sourcePath]);

    return (
        <InternalLink
            link={link}
            onClick={clickHandler}
            onAuxClick={clickHandler}
            onMouseOver={event => {
                const linktext = link.obsidianLink();
                if (!linktext) return;
                // onInternalLinkMouseover
                app.workspace.trigger("hover-link", {
                    event,
                    source: "preview",
                    hoverParent: { hoverPopover: null },
                    targetEl: event.currentTarget,
                    linktext: linktext,
                    sourcePath: sourcePath,
                });
            }}
            {...props}
        />
    )
}

function ExternalLink({ href, className, children, ...props }) {
    return (
        <a
            rel="noopener nofollow"
            className={combineClasses("external-link", className)}
            href={href}
            target="_blank"
        >
            {children ?? href}
        </a>
    )
}

function Pill({ className, children, link, onClick, ...props }) {
    return (link
        ? <InternalLink
            className={combineClasses("evergarden pill interactive", className)}
            link={link}
            {...props}
        >
            {children}
        </InternalLink>
        : (onClick
            ? <button
                type="button"
                className={combineClasses("evergarden pill interactive", className)}
                onClick={onClick}
                {...props}
            >
                {children}
            </button>
            : <span
                className={combineClasses("evergarden pill", className)}
                {...props}
            >
                {children}
            </span>
        )
    )
}

function Badge({ className, children, ...props } : {
    className?: string,
    children?: ComponentChildren,
    props?: any
}) {
    return <span
        className={combineClasses("evergarden badge", className)}
        {...props}
    >
        {children}
    </span>
}

function Button({ className, mod, variant, isLoading, children, ...props } : {
    className?: string,
    mod?: null | "cta" | "warning" | "destructive" | "cancel",
    variant?: null | "contained" | "outlined" | "text",
    isLoading?: boolean,
    children?: ComponentChildren,
    props: any
}) {
    return (
        <button
            type="button"
            className={combineClasses(
                "evergarden",
                mod? `mod-${mod}` : null,
                variant? `var-${variant}` : null,
                isLoading? "mod-loading": null,
                className,
            )}
            {...props}
        >
            {children}
        </button>
    )
}

function ClickableIcon({
    className, 
    icon,
    onClick,
    isActive,
    disabled,
    label,
    ...props
}) {
    return (
        <div
            className={combineClasses(
                "evergarden",
                "clickable-icon",
                className,
                isActive? " is-active" : "",
            )}
            aria-disabled={disabled}
            aria-label={label}
            onClick={onClick}
            {...props}
        >
            <dc.Icon icon={icon} />
        </div>
    )
}

function Checkbox({ className, ...props } : { className: string, props: any }) {
    return <dc.Checkbox
        className={combineClasses("evergarden checkbox", className)}
        {...props}
    />
}

return {
    InternalLink,
    SelfHandledInternalLink,
    ExternalLink,
    Pill,
    Badge,
    Button,
    ClickableIcon,
    Checkbox,
}