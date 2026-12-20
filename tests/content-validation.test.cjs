const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const ts = require("typescript");

require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  module._compile(compiled.outputText, filename);
};

const { validateContent } = require("../lib/content-validation.ts");

function validScheme() {
  return {
    topic: "welfare",
    publishedAt: "2026-12-12",
    name: { en: "Scheme name", bn: "" },
    summary: { en: "Summary", bn: "" },
    description: { en: "Description", bn: "" },
    gramPanchayats: ["all"],
    schemeLocation: {
      address: { en: "Sarenga", bn: "" },
      showMap: false,
      latitude: null,
      longitude: null,
    },
    budget: { en: "", bn: "" },
    eligibility: { en: "", bn: "" },
    benefits: { en: "", bn: "" },
    documents: { en: "", bn: "" },
    instructions: { en: "", bn: "" },
    office: {
      name: { en: "", bn: "" },
      location: { en: "", bn: "" },
    },
  };
}

test("scheme details requested as optional can all be blank", () => {
  assert.doesNotThrow(() => validateContent("schemes", validScheme()));
});

test("optional scheme fields accept independent English and Bengali values", () => {
  const draft = validScheme();
  draft.budget.bn = "500 টাকা";
  draft.eligibility.en = "Residents of the block";
  draft.office.name.bn = "স্থানীয় দপ্তর";
  assert.doesNotThrow(() => validateContent("schemes", draft));
});

test("an enabled scheme map requires a valid point selected on the map", () => {
  const withoutPin = validScheme();
  withoutPin.schemeLocation.showMap = true;
  assert.throws(() => validateContent("schemes", withoutPin), /Set a valid pin on the map/);

  const withPin = validScheme();
  withPin.schemeLocation.showMap = true;
  withPin.schemeLocation.latitude = 22.77;
  withPin.schemeLocation.longitude = 87.03;
  assert.doesNotThrow(() => validateContent("schemes", withPin));
});
