import { useEffect, useRef } from 'react'
import {
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  Strikethrough,
  Underline,
} from 'lucide-react'

const TOOLBAR_BUTTONS = [
  { label: 'H1', cmd: 'formatBlock', val: 'H1', title: 'Heading 1' },
  { label: 'H2', cmd: 'formatBlock', val: 'H2', title: 'Heading 2' },
  { label: 'H3', cmd: 'formatBlock', val: 'H3', title: 'Heading 3' },
  { icon: Bold, cmd: 'bold', title: 'Bold' },
  { icon: Italic, cmd: 'italic', title: 'Italic' },
  { icon: Underline, cmd: 'underline', title: 'Underline' },
  { icon: Strikethrough, cmd: 'strikeThrough', title: 'Strikethrough' },
  { icon: List, cmd: 'insertUnorderedList', title: 'Bulleted List' },
  { icon: ListOrdered, cmd: 'insertOrderedList', title: 'Numbered List' },
]

export default function RichTextEditor({ value = '', onChange, placeholder }) {
  const editorRef = useRef(null)

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    if (el.innerHTML !== value && document.activeElement !== el) {
      el.innerHTML = value || ''
    }
  }, [value])

  const exec = (cmd, val = null) => {
    editorRef.current?.focus()
    document.execCommand(cmd, false, val)
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML)
    }
  }

  const handleLinkClick = () => {
    const el = editorRef.current
    if (!el) return
    el.focus()

    const selection = window.getSelection()
    const savedRange =
      selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null

    const anchorNode = selection?.anchorNode
    const anchorEl =
      anchorNode?.nodeType === Node.ELEMENT_NODE
        ? anchorNode.closest('a')
        : anchorNode?.parentElement?.closest('a')

    const existingHref = anchorEl?.getAttribute('href') || ''
    const input = window.prompt(
      existingHref
        ? 'Edit link URL (leave blank to remove link):'
        : 'Enter link URL (https://...):',
      existingHref || 'https://'
    )
    if (input === null) return

    el.focus()
    if (savedRange && selection) {
      selection.removeAllRanges()
      selection.addRange(savedRange)
    }

    const trimmed = input.trim()
    if (!trimmed) {
      if (anchorEl) {
        document.execCommand('unlink', false, null)
        onChange(el.innerHTML)
      }
      return
    }

    const safeHref = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    if (anchorEl) {
      anchorEl.setAttribute('href', safeHref)
      anchorEl.setAttribute('target', '_blank')
      anchorEl.setAttribute('rel', 'noopener noreferrer')
    } else if (savedRange && !savedRange.collapsed) {
      document.execCommand('createLink', false, safeHref)
      const created = el.querySelectorAll(`a[href="${CSS.escape(safeHref)}"]`)
      created.forEach((a) => {
        a.setAttribute('target', '_blank')
        a.setAttribute('rel', 'noopener noreferrer')
      })
    } else {
      const link = document.createElement('a')
      link.setAttribute('href', safeHref)
      link.setAttribute('target', '_blank')
      link.setAttribute('rel', 'noopener noreferrer')
      link.textContent = safeHref
      if (savedRange) {
        savedRange.insertNode(link)
      } else {
        el.appendChild(link)
      }
    }

    onChange(el.innerHTML)
  }

  return (
    <div className="overflow-hidden rounded-lg border border-[#111114]/15 bg-[#FFFDF9]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#111114]/10 bg-[#FFF6DD] px-2 py-1.5">
        {TOOLBAR_BUTTONS.map((btn) => {
          const Icon = btn.icon
          return (
            <button
              key={btn.title}
              type="button"
              title={btn.title}
              onMouseDown={(e) => {
                e.preventDefault()
                exec(btn.cmd, btn.val || null)
              }}
              className="inline-flex h-7 min-w-7 cursor-pointer items-center justify-center rounded px-1.5 text-[11px] font-semibold text-[#111114] transition-colors hover:bg-[#FFE7A0]"
            >
              {Icon ? <Icon className="h-3.5 w-3.5" /> : btn.label}
            </button>
          )
        })}
        <button
          type="button"
          title="Insert or edit link"
          onMouseDown={(e) => {
            e.preventDefault()
            handleLinkClick()
          }}
          className="inline-flex h-7 min-w-7 cursor-pointer items-center justify-center gap-1 rounded px-1.5 text-[11px] font-semibold text-[#111114] transition-colors hover:bg-[#FFE7A0]"
        >
          <Link2 className="h-3.5 w-3.5" />
          <span>Link</span>
        </button>
      </div>

      {/* Editable Area */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder || 'Write formatted breakdown notes...'}
        onInput={(e) => onChange(e.currentTarget.innerHTML)}
        className="min-h-[110px] px-3 py-2.5 text-sm leading-relaxed text-[#111114] focus:outline-none [&_a]:text-[#785308] [&_a]:underline [&_a]:underline-offset-4 [&_h1]:font-editorial [&_h1]:text-2xl [&_h1]:font-medium [&_h1]:my-1 [&_h2]:font-editorial [&_h2]:text-xl [&_h2]:font-medium [&_h2]:my-1 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1"
      />
    </div>
  )
}

