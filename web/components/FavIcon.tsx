type FavIconProps = {
  className?: string
}

const FavIconBlack = ({className}: FavIconProps) => (
  <img
    src="https://www.compassmeet.com/favicon-black.svg"
    alt="Compass logo"
    className={`size-12 ${className ?? ''}`}
  />
)

export default FavIconBlack
