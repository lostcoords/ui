import "./entry.js"
import Editor from "../../dummy/app/javascript/controllers/expense_editor_controller.js"
import Split from "../../dummy/app/javascript/controllers/expense_split_controller.js"

window.Stimulus.register("expense-editor", Editor)
window.Stimulus.register("expense-split", Split)
