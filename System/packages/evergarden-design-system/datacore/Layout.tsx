const { Datacore } = VPS.require("violet-datacore");
dc = Datacore.wrap(dc);

const { combineClasses } = await dc.require("evergarden-design-system", "utils");

function List({ className, children, ...props }) {
    return (
        <ul
            className={combineClasses(
                "evergarden list-container",
                className
            )}
            {...props}
        >
            {children}
        </ul>
    )
}

function ListItem({
    className,
    children,
    clickable,
    ...props
}) {
    return (
        <li
            className={combineClasses(
                "evergarden list-item",
                className,
                clickable? "is-clickable" : null
            )}
            {...props}
        >
            {children}
        </li>
    )
}

return { List, ListItem }