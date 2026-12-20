import { useState, useEffect } from "react";

export default function MenuBar({ menus }) {
  const [openIndex, setOpenIndex] = useState(null);

  useEffect(() => {
    if (openIndex === null) return;
    const close = () => setOpenIndex(null);
    const closeOnEscape = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [openIndex]);

  return (
    <div className="menu-bar">
      {menus.map((menu, index) => (
        <div key={menu.label} className="menu">
          <button
            className={"menu-label" + (openIndex === index ? " open" : "")}
            onMouseDown={(e) => e.preventDefault()}
            onMouseEnter={() => {
              if (openIndex !== null) setOpenIndex(index);
            }}
            onClick={(e) => {
              e.stopPropagation();
              setOpenIndex(openIndex === index ? null : index);
            }}
          >
            {menu.label}
          </button>

          {openIndex === index && (
            <div className="menu-dropdown">
              {menu.items.map((item, itemIndex) =>
                item.separator ? (
                  <div key={itemIndex} className="menu-separator" />
                ) : (
                  <button
                    key={item.label}
                    className="menu-item"
                    disabled={item.disabled}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenIndex(null);
                      item.action();
                    }}
                  >
                    <span>
                      <span className="menu-check">{item.checked ? "✓" : ""}</span>
                      {item.label}
                    </span>
                  </button>
                )
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}