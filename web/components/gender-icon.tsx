import {type Gender} from 'common/gender'
import {BsFillPersonFill} from 'react-icons/bs'
import {
  PiGenderFemaleBold,
  PiGenderMaleBold,
  PiGenderNonbinaryBold,
  PiGenderTransgenderBold,
} from 'react-icons/pi'
import {cn} from 'web/lib/util/cn'

export default function GenderIcon(props: {gender: Gender; className: string; hasColor?: boolean}) {
  const {gender, className, hasColor} = props
  if (gender == 'male') {
    return (
      <PiGenderMaleBold
        className={cn(hasColor ? 'text-accent-fg dark:text-accent-fg' : '', className)}
      />
    )
  }
  if (gender == 'female') {
    return (
      <PiGenderFemaleBold
        className={cn(hasColor ? 'text-fg-muted dark:text-fg-muted' : '', className)}
      />
    )
  }
  if (gender == 'non-binary') {
    return (
      <PiGenderNonbinaryBold
        className={cn(hasColor ? 'text-fg-muted dark:text-fg-muted' : '', className)}
      />
    )
  }
  if (gender == 'trans-woman') {
    return (
      <PiGenderTransgenderBold
        className={cn(hasColor ? 'text-fg-muted dark:text-fg-muted' : '', className)}
      />
    )
  }
  if (gender == 'trans-man') {
    return (
      <PiGenderTransgenderBold
        className={cn(hasColor ? 'text-accent-fg dark:text-accent-fg' : '', className)}
      />
    )
  }
  return (
    <BsFillPersonFill
      className={cn(hasColor ? 'text-accent-fg dark:text-accent-fg' : '', className)}
    />
  )
}
