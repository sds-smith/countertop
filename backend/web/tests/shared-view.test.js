import assert from "node:assert/strict";
import test from "node:test";

import { pageHeader, statePanel } from "../views/shared.js";

test("pageHeader renders an eyebrow, title heading, and description", () => {
  const node = pageHeader("Home", "Recently heard.");
  assert.equal(node.type, "header");
  const [eyebrow, heading, description] = node.props.children;
  assert.equal(eyebrow.props.children, "Countertop collection");
  assert.equal(heading.type, "h1");
  assert.equal(heading.props.children, "Home");
  assert.equal(description.props.children, "Recently heard.");
});

test("statePanel falls back to a message-only panel without an action label", () => {
  const node = statePanel("Nothing to show.");
  const [message, retry] = node.props.children;
  assert.equal(message.props.children, "Nothing to show.");
  assert.equal(retry, undefined);
});

test("statePanel renders a labeled retry button that invokes the action", () => {
  let invoked = false;
  const node = statePanel("Unavailable.", "Retry now", () => {
    invoked = true;
  });
  const [, retry] = node.props.children;
  assert.equal(retry.type, "button");
  assert.equal(retry.props["aria-label"], "Retry now");
  retry.props.onClick();
  assert.equal(invoked, true);
});
