import { createContext } from 'react'

/**
 * DOM node of the FormDialog footer slot, so nested forms can portal their action bar into it.
 * `undefined` means "not inside a FormDialog"; `null` means "inside one, slot not mounted yet".
 */
export const FormDialogFooterContext = createContext<HTMLElement | null | undefined>(undefined)
