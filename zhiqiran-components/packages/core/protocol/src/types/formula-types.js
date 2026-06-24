import { FORMULA_COMMAND_TYPES } from "../constants/command-types";
export const FORMULA_COMMAND_MAP = {
    insertToken: FORMULA_COMMAND_TYPES.insertToken,
    replaceSubexpression: FORMULA_COMMAND_TYPES.replaceSubexpression,
    deleteSelection: FORMULA_COMMAND_TYPES.deleteSelection,
    setCursor: FORMULA_COMMAND_TYPES.setCursor,
    highlightSubexpression: FORMULA_COMMAND_TYPES.highlightSubexpression,
    showEquivalentForm: FORMULA_COMMAND_TYPES.showEquivalentForm,
    lockEditor: FORMULA_COMMAND_TYPES.lockEditor,
    unlockEditor: FORMULA_COMMAND_TYPES.unlockEditor,
    resetFormula: FORMULA_COMMAND_TYPES.resetFormula,
    showTransformationStep: FORMULA_COMMAND_TYPES.showTransformationStep,
    highlightChangedTerms: FORMULA_COMMAND_TYPES.highlightChangedTerms,
    annotateTransformation: FORMULA_COMMAND_TYPES.annotateTransformation,
    replayTransformation: FORMULA_COMMAND_TYPES.replayTransformation,
    openPaletteGroup: FORMULA_COMMAND_TYPES.openPaletteGroup,
    insertTemplate: FORMULA_COMMAND_TYPES.insertTemplate,
    pinSymbol: FORMULA_COMMAND_TYPES.pinSymbol,
};
//# sourceMappingURL=formula-types.js.map