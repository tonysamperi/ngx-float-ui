import {Component} from "@angular/core";
import {TestBed} from "@angular/core/testing";
import {By} from "@angular/platform-browser";
import {userEvent} from "vitest/browser";
import {NgxFloatUiDirective, NgxFloatUiModule, NgxFloatUiTriggers} from "ngx-float-ui";

@Component({
    imports: [NgxFloatUiModule],
    template: `
        <button floatUi="Tip">Button</button>
        <a href="#target" floatUi="Tip">Link</a>
        <input floatUi="Tip">
        <div contenteditable="true" floatUi="Tip"></div>
        <a floatUi="Tip">Anchor</a>
        <div floatUi="Tip"><input></div>
    `
})
class TriggerHostComponent {}

function setup(selector: string, trigger = NgxFloatUiTriggers.click) {
    const fixture = TestBed.createComponent(TriggerHostComponent);
    const host = fixture.debugElement.query(By.css(selector));
    const element: HTMLElement = host.nativeElement;
    const directive = host.injector.get(NgxFloatUiDirective);
    directive.showTrigger = trigger;
    const listen = vi.spyOn(element, "addEventListener");
    const toggle = vi.spyOn(directive, "toggle").mockImplementation(() => {});
    fixture.detectChanges();
    const listeners = listen.mock.calls.map(([name]) => name);
    return {directive, element, fixture, listeners, toggle};
}

describe("Float UI trigger listeners", () => {
    it.each(["button", "a[href]", "input", "[contenteditable]"])("leaves keyboard handling to %s", selector => {
        const {element, listeners, toggle} = setup(selector);
        expect(listeners).not.toContain("keydown");
        expect(element.hasAttribute("tabindex")).toBe(!1);
        element.dispatchEvent(new KeyboardEvent("keydown", {key: "Enter"}));
        element.dispatchEvent(new KeyboardEvent("keydown", {key: " "}));
        expect(toggle).not.toHaveBeenCalled();
    });

    it.each(["{Enter}", " "])("toggles once via native button activation with %s", async key => {
        const {element, toggle} = setup("button");
        element.focus();
        await userEvent.keyboard(key);
        expect(toggle).toHaveBeenCalledTimes(1);
    });

    it.each(["div[floatUi]:not([contenteditable])", "a:not([href])"])("supports keyboard activation on %s", selector => {
        const {element, listeners, toggle} = setup(selector);
        expect(element.tabIndex).toBe(0);
        expect(listeners.filter(name => name === "keydown")).toHaveLength(1);
        expect(listeners).not.toContain("focus");
        expect(listeners).not.toContain("blur");
        for (const key of ["Enter", " "]) {
            const event = new KeyboardEvent("keydown", {key, cancelable: !0});
            element.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(!0);
            expect(toggle).toHaveBeenCalledTimes(1);
            toggle.mockClear();
        }
    });

    it("ignores child events, repeated, modified, unrelated and cancelled keys", () => {
        const {element, toggle} = setup("div:not([contenteditable])[floatUi]");
        const cancelled = new KeyboardEvent("keydown", {key: "Enter", cancelable: !0});
        cancelled.preventDefault();
        element.dispatchEvent(cancelled);
        element.querySelector("input")!.dispatchEvent(new KeyboardEvent("keydown", {key: " ", bubbles: !0}));
        element.dispatchEvent(new KeyboardEvent("keydown", {key: "Enter", repeat: !0}));
        element.dispatchEvent(new KeyboardEvent("keydown", {key: "Enter", ctrlKey: !0}));
        element.dispatchEvent(new KeyboardEvent("keydown", {key: "Tab"}));
        expect(toggle).not.toHaveBeenCalled();
    });

    it.each([NgxFloatUiTriggers.none, NgxFloatUiTriggers.mousedown])("skips keyboard and focus listeners for %s", trigger => {
        const {listeners} = setup("a:not([href])", trigger);
        expect(listeners).not.toContain("keydown");
        expect(listeners).not.toContain("focus");
        expect(listeners).not.toContain("blur");
    });

    it("handles focus and blur only for hover and removes listeners on destroy", () => {
        const {directive, element, fixture, listeners} = setup("a:not([href])", NgxFloatUiTriggers.hover);
        expect(listeners).not.toContain("keydown");
        const show = vi.spyOn(directive, "scheduledShow").mockImplementation(() => {});
        const hide = vi.spyOn(directive, "scheduledHide").mockImplementation(() => {});
        element.focus();
        element.blur();
        expect(show).toHaveBeenCalledWith(directive.showDelay);
        expect(hide).toHaveBeenCalledWith(null, directive.hideTimeout);
        fixture.destroy();
        element.dispatchEvent(new FocusEvent("focus"));
        element.dispatchEvent(new FocusEvent("blur"));
        expect(show).toHaveBeenCalledTimes(1);
        expect(hide).toHaveBeenCalledTimes(1);
    });
});
