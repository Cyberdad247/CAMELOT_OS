// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TacticalSlider } from './TacticalSlider';
import { TooltipVisor } from './TooltipVisor';

describe('Excalibur UI Atoms Extra (TacticalSlider & TooltipVisor)', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {
      vibrate: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  describe('TacticalSlider', () => {
    it('renders label, formatted value readout, 44px touch target, and ARIA attributes', () => {
      const handleChange = vi.fn();
      render(
        React.createElement(TacticalSlider, {
          label: 'Thermal Ceiling',
          value: 64,
          min: 0,
          max: 100,
          unit: '%',
          onChange: handleChange,
        }),
      );

      expect(screen.getByText('Thermal Ceiling')).toBeInTheDocument();
      const readout = screen.getByTestId('tactical-slider-readout');
      expect(readout).toHaveTextContent('64%');
      expect(readout).toHaveClass('tabular-nums');
      expect(readout).toHaveClass('text-[#D4AF37]');

      const slider = screen.getByRole('slider', { name: 'Thermal Ceiling' });
      expect(slider).toHaveClass('min-h-[44px]');
      expect(slider).toHaveAttribute('aria-valuemin', '0');
      expect(slider).toHaveAttribute('aria-valuemax', '100');
      expect(slider).toHaveAttribute('aria-valuenow', '64');
      expect(slider).toHaveAttribute('aria-valuetext', '64%');
    });

    it('invokes onChange with numeric value and triggers tick haptic (8ms)', () => {
      const handleChange = vi.fn();
      render(
        React.createElement(TacticalSlider, {
          label: 'Warp Gain',
          value: 20,
          min: 0,
          max: 100,
          step: 5,
          onChange: handleChange,
        }),
      );

      const slider = screen.getByRole('slider', { name: 'Warp Gain' });
      fireEvent.change(slider, { target: { value: '55' } });

      expect(handleChange).toHaveBeenCalledTimes(1);
      expect(handleChange).toHaveBeenCalledWith(55);
      expect(navigator.vibrate).toHaveBeenCalledWith(8);
    });

    it('shifts accent to garnet alert (#DE4258) at or above warningThreshold', () => {
      const handleChange = vi.fn();
      const { container } = render(
        React.createElement(TacticalSlider, {
          label: 'RAM Pressure',
          value: 90,
          min: 0,
          max: 100,
          warningThreshold: 85,
          unit: '%',
          onChange: handleChange,
        }),
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveAttribute('data-warning', 'true');
      expect(wrapper).toHaveClass('border-[#DE4258]/60');

      const readout = screen.getByTestId('tactical-slider-readout');
      expect(readout).toHaveClass('text-[#DE4258]');

      const slider = screen.getByRole('slider', { name: 'RAM Pressure' });
      expect(slider).toHaveClass('accent-[#DE4258]');
    });

    it('respects disabled state and suppresses onChange and haptics', () => {
      const handleChange = vi.fn();
      render(
        React.createElement(TacticalSlider, {
          label: 'Locked Thruster',
          value: 50,
          disabled: true,
          onChange: handleChange,
        }),
      );

      const slider = screen.getByRole('slider', { name: 'Locked Thruster' });
      expect(slider).toBeDisabled();

      fireEvent.change(slider, { target: { value: '75' } });
      expect(handleChange).not.toHaveBeenCalled();
      expect(navigator.vibrate).not.toHaveBeenCalled();
    });
  });

  describe('TooltipVisor', () => {
    it('shows tooltip on hover with role="tooltip" and aria-describedby, and hides on mouseLeave', () => {
      render(
        React.createElement(TooltipVisor, {
          content: 'NODE LATENCY: 4ms',
          children: React.createElement('button', { type: 'button' }, 'Inspect'),
        }),
      );

      const trigger = screen.getByRole('button', { name: 'Inspect' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      fireEvent.mouseEnter(trigger);
      const tooltip = screen.getByRole('tooltip');
      expect(tooltip).toBeInTheDocument();
      expect(tooltip).toHaveTextContent('NODE LATENCY: 4ms');
      expect(tooltip).toHaveClass('glass-panel-visor');
      expect(trigger).toHaveAttribute('aria-describedby', tooltip.id);

      fireEvent.mouseLeave(trigger);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      expect(trigger).not.toHaveAttribute('aria-describedby');
    });

    it('shows tooltip on focus and hides on Escape or blur', () => {
      render(
        React.createElement(TooltipVisor, {
          content: 'WARP KEYPASS VERIFIED',
          placement: 'bottom',
          children: React.createElement('button', { type: 'button' }, 'Status'),
        }),
      );

      const trigger = screen.getByRole('button', { name: 'Status' });

      fireEvent.focus(trigger);
      expect(screen.getByRole('tooltip')).toHaveTextContent('WARP KEYPASS VERIFIED');

      fireEvent.keyDown(trigger, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      fireEvent.focus(trigger);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.blur(trigger);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });
});
