/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, attributes } from "../attributes.ts"
import type { IconName } from "../generated/icons.ts"
import type { CarouselProps, CarouselSlidePartProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"
import { lcIconButton } from "./icon_button.tsx"

type Slide = [content: Child, attributes: Attrs]

/** The builder lc_carousel yields: each `carousel.slide` adds one. */
export class CarouselBuilder {
  readonly slides: Slide[] = []
  readonly signatures = { slide: [] }

  /** Records a slide; lc_carousel renders the row of slides after the block. */
  slide = (props: CarouselSlidePartProps = {}, block?: Child | (() => Child)): null => {
    this.slides.push([typeof block === "function" ? block() : block, props])
    return null
  }
}

function controls(
  count: number,
  start: number,
  dots: boolean,
  counter: boolean,
  previousLabel: string,
  nextLabel: string,
): Html {
  const step = (direction: "previous" | "next", icon: IconName, disabled: boolean) =>
    lcIconButton({
      label: direction === "previous" ? previousLabel : nextLabel,
      icon,
      variant: "secondary",
      shape: "round",
      aria: { disabled: disabled ? true : null },
      data: { slot: `carousel-${direction}` },
    })
  const dotRow = dots ? (
    <div data-slot="carousel-dots">
      {Array.from({ length: count }, (_, index) => (
        <button
          {...attributes({
            type: "button",
            aria: {
              label: t("lostcoords.ui.carousel.go_to", { index: index + 1 }),
              current: index === start ? true : null,
            },
            data: { slot: "carousel-dot" },
          })}
        />
      ))}
    </div>
  ) : null
  // The slides' own names and the status say where the reader is; the counter is for the eye.
  const shown = counter ? (
    <span aria-hidden="true" data-slot="carousel-counter">
      {t("lostcoords.ui.carousel.counter", { index: start + 1, count })}
    </span>
  ) : null
  return (
    <div data-slot="carousel-controls">
      {[
        step("previous", "chevron-left", start === 0),
        dotRow,
        shown,
        step("next", "chevron-right", start === count - 1),
        <p class="lc-sr-only" role="status" data-slot="carousel-status" />,
      ]}
    </div>
  )
}

/** Slides in a row that scrolls and snaps to each one. Previous and next, a dot per slide and the arrow keys move by a slide. */
export function lcCarousel(
  props: CarouselProps,
  content?: Child | ((builder: CarouselBuilder) => Child),
): Html {
  const [
    {
      label,
      start,
      dots,
      counter,
      previous_label: previousLabel,
      next_label: nextLabel,
      position_label: positionLabel,
      viewport_attributes: viewportAttributes,
    },
    rest,
  ] = parse("carousel", "lc_carousel", props)
  for (const [name, value] of Object.entries({
    label,
    previous_label: previousLabel,
    next_label: nextLabel,
    position_label: positionLabel,
  }))
    lcLabel(value, name)
  if (!["%{index}", "%{count}"].every((name) => String(positionLabel).includes(name)))
    throw new TypeError('position_label: needs %{index} and %{count}, as in "%{index} of %{count}"')
  const parts = new CarouselBuilder()
  if (typeof content === "function") content(parts)
  if (parts.slides.length === 0) throw new TypeError("lc_carousel needs at least one slide")
  const count = parts.slides.length
  if (!Number.isInteger(start) || start < 0 || start >= count)
    throw new TypeError(`start: must be a slide, from 0 to ${count - 1}`)

  const slides = parts.slides.map(([slide, slideAttributes], index) => {
    const defaults = {
      role: "group",
      aria: {
        roledescription: t("lostcoords.ui.carousel.slide"),
        label: String(positionLabel)
          .replace("%{index}", String(index + 1))
          .replace("%{count}", String(count)),
      },
      data: { slot: "carousel-slide" },
    }
    return <div {...attributes(defaults, slideAttributes)}>{slide}</div>
  })
  const viewport = (
    <div {...attributes({ tabindex: 0, data: { slot: "carousel-viewport" } }, viewportAttributes)}>
      {slides}
    </div>
  )
  const root = {
    class: "lc-carousel",
    aria: { roledescription: t("lostcoords.ui.carousel.carousel"), label },
    data: {
      slot: "carousel",
      controller: "lc-carousel",
      lc_carousel_start: start > 0 ? start : null,
      lc_carousel_counter: counter
        ? t("lostcoords.ui.carousel.counter", { index: "%{index}", count })
        : null,
    },
  }
  return (
    <section {...attributes(root, rest)}>
      {[
        viewport,
        count > 1
          ? controls(
              count,
              start,
              Boolean(dots),
              Boolean(counter),
              String(previousLabel),
              String(nextLabel),
            )
          : null,
      ]}
    </section>
  )
}
