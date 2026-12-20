type LogoProps = {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

export function Logo({ size = 'md', className = '' }: LogoProps) {
  return (
    <img
      src="/logo.jpg"
      alt="Blue Jeans Baby logo"
      className={`brand-logo brand-logo--${size} ${className}`.trim()}
      width={96}
      height={96}
    />
  );
}
