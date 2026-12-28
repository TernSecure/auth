import { cva, type VariantProps } from "class-variance-authority"
import { useMemo } from "react"

import { cn } from "../../lib/utils"
import { Label } from "./label"
import { Separator } from "./separator"

function FieldSet({ className, ...props }: React.ComponentProps<"fieldset">) {
  return (
    <fieldset
      data-slot="field-set"
      className={cn(
        "tern:flex tern:flex-col tern:gap-6",
        "tern:has-[>[data-slot=checkbox-group]]:gap-3 tern:has-[>[data-slot=radio-group]]:gap-3",
        className
      )}
      {...props}
    />
  )
}

function FieldLegend({
  className,
  variant = "legend",
  ...props
}: React.ComponentProps<"legend"> & { variant?: "legend" | "label" }) {
  return (
    <legend
      data-slot="field-legend"
      data-variant={variant}
      className={cn(
        "tern:mb-3 tern:font-medium",
        "tern:data-[variant=legend]:text-base",
        "tern:data-[variant=label]:text-sm",
        className
      )}
      {...props}
    />
  )
}

function FieldGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="field-group"
      className={cn(
        "tern:group/field-group tern:@container/field-group tern:flex tern:w-full tern:flex-col tern:gap-7 tern:data-[slot=checkbox-group]:gap-3 tern:[&>[data-slot=field-group]]:gap-4",
        className
      )}
      {...props}
    />
  )
}

const fieldVariants = cva(
  "tern:group/field tern:flex tern:w-full tern:gap-3 tern:data-[invalid=true]:text-destructive",
  {
    variants: {
      orientation: {
        vertical: ["tern:flex-col tern:[&>*]:w-full tern:[&>.sr-only]:w-auto"],
        horizontal: [
          "tern:flex-row tern:items-center",
          "tern:[&>[data-slot=field-label]]:flex-auto",
          "tern:has-[>[data-slot=field-content]]:items-start tern:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px",
        ],
        responsive: [
          "tern:flex-col tern:[&>*]:w-full tern:[&>.sr-only]:w-auto tern:@md/field-group:flex-row tern:@md/field-group:items-center tern:@md/field-group:[&>*]:w-auto",
          "tern:@md/field-group:[&>[data-slot=field-label]]:flex-auto",
          "tern:@md/field-group:has-[>[data-slot=field-content]]:items-start tern:@md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px",
        ],
      },
    },
    defaultVariants: {
      orientation: "vertical",
    },
  }
)

function Field({
  className,
  orientation = "vertical",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof fieldVariants>) {
  return (
    <div
      role="group"
      data-slot="field"
      data-orientation={orientation}
      className={cn(fieldVariants({ orientation }), className)}
      {...props}
    />
  )
}

function FieldContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="field-content"
      className={cn(
        "tern:group/field-content tern:flex tern:flex-1 tern:flex-col tern:gap-1.5 tern:leading-snug",
        className
      )}
      {...props}
    />
  )
}

function FieldLabel({
  className,
  ...props
}: React.ComponentProps<typeof Label>) {
  return (
    <Label
      data-slot="field-label"
      className={cn(
        "tern:group/field-label tern:peer/field-label tern:flex tern:w-fit tern:gap-2 tern:leading-snug tern:group-data-[disabled=true]/field:opacity-50",
        "tern:has-[>[data-slot=field]]:w-full tern:has-[>[data-slot=field]]:flex-col tern:has-[>[data-slot=field]]:rounded-md tern:has-[>[data-slot=field]]:border tern:[&>*]:data-[slot=field]:p-4",
        "tern:has-data-[state=checked]:bg-primary/5 tern:has-data-[state=checked]:border-primary tern:dark:has-data-[state=checked]:bg-primary/10",
        className
      )}
      {...props}
    />
  )
}

function FieldTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="field-label"
      className={cn(
        "tern:flex tern:w-fit tern:items-center tern:gap-2 tern:text-sm tern:leading-snug tern:font-medium tern:group-data-[disabled=true]/field:opacity-50",
        className
      )}
      {...props}
    />
  )
}

function FieldDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="field-description"
      className={cn(
        "tern:text-muted-foreground tern:text-sm tern:leading-normal tern:font-normal tern:group-has-[[data-orientation=horizontal]]/field:text-balance",
        "tern:last:mt-0 tern:nth-last-2:-mt-1 tern:[[data-variant=legend]+&]:-mt-1.5",
        "tern:[&>a:hover]:text-primary tern:[&>a]:underline tern:[&>a]:underline-offset-4",
        className
      )}
      {...props}
    />
  )
}

function FieldSeparator({
  children,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  children?: React.ReactNode
}) {
  return (
    <div
      data-slot="field-separator"
      data-content={!!children}
      className={cn(
        "tern:relative tern:-my-2 tern:h-5 tern:text-sm tern:group-data-[variant=outline]/field-group:-mb-2",
        className
      )}
      {...props}
    >
      <Separator className="tern:absolute tern:inset-0 tern:top-1/2" />
      {children && (
        <span
          className="tern:bg-background tern:text-muted-foreground tern:relative tern:mx-auto tern:block tern:w-fit tern:px-2"
          data-slot="field-separator-content"
        >
          {children}
        </span>
      )}
    </div>
  )
}

function FieldError({
  className,
  children,
  errors,
  ...props
}: React.ComponentProps<"div"> & {
  errors?: Array<{ message?: string } | undefined>
}) {
  const content = useMemo(() => {
    if (children) {
      return children
    }

    if (!errors?.length) {
      return null
    }

    const uniqueErrors = [
      ...new Map(errors.map((error) => [error?.message, error])).values(),
    ]

    if (uniqueErrors?.length == 1) {
      return uniqueErrors[0]?.message
    }

    return (
      <ul className="tern:ml-4 tern:flex tern:list-disc tern:flex-col tern:gap-1">
        {uniqueErrors.map(
          (error, index) =>
            error?.message && <li key={index}>{error.message}</li>
        )}
      </ul>
    )
  }, [children, errors])

  if (!content) {
    return null
  }

  return (
    <div
      role="alert"
      data-slot="field-error"
      className={cn("tern:text-destructive tern:text-sm tern:font-normal", className)}
      {...props}
    >
      {content}
    </div>
  )
}

export {
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldContent,
  FieldTitle,
}
