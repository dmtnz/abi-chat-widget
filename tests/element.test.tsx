// @vitest-environment jsdom
import { act } from "preact/test-utils";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { AbiChatElement, TAG } from "../src/element";

beforeAll(() => {
  if (!customElements.get(TAG)) customElements.define(TAG, AbiChatElement);
});

afterEach(() => {
  document.body.replaceChildren();
  sessionStorage.clear();
});

function mount(attributes: Record<string, string> = {}): ShadowRoot {
  const element = document.createElement(TAG);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  act(() => {
    document.body.append(element);
  });
  return element.shadowRoot!;
}

describe("<abi-chat>", () => {
  it("se pinta dentro de un Shadow DOM con sus propios estilos", () => {
    const shadow = mount();

    expect(shadow.querySelector("style")).not.toBeNull();
    expect(shadow.querySelector(".launcher")).not.toBeNull();
    expect(document.querySelector(".launcher")).toBeNull();
    expect(document.getElementById("abi-chat-fonts")).not.toBeNull();
  });

  it("abre la ventanilla con el saludo y las sugerencias", () => {
    const shadow = mount();

    act(() => {
      shadow.querySelector<HTMLButtonElement>(".launcher")!.click();
    });

    const dialog = shadow.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toContain("Hola, soy Kiara");
    expect(shadow.querySelectorAll(".suggestions button")).toHaveLength(3);
    expect(shadow.activeElement).toBe(shadow.querySelector("input"));
  });

  it("empieza abierto con el atributo open y se cierra con Escape", () => {
    const shadow = mount({ open: "" });
    const dialog = shadow.querySelector('[role="dialog"]')!;

    act(() => {
      dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });

    expect(shadow.querySelector('[role="dialog"]')).toBeNull();
    expect(shadow.activeElement).toBe(shadow.querySelector(".launcher"));
  });

  it("coloca el widget a la izquierda con position=bottom-left", () => {
    const shadow = mount({ position: "bottom-left" });

    expect(shadow.querySelector(".root")!.getAttribute("data-position")).toBe("bottom-left");
  });

  it("desactiva el botón de enviar si el campo está vacío", () => {
    const shadow = mount({ open: "" });

    expect(shadow.querySelector<HTMLButtonElement>(".send-button")!.disabled).toBe(true);
  });

  it("limpia el Shadow DOM al quitarlo de la página", () => {
    const shadow = mount();

    act(() => {
      document.querySelector(TAG)!.remove();
    });

    expect(shadow.childNodes).toHaveLength(0);
  });
});
