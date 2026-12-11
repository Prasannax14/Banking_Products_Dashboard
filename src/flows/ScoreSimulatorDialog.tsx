import { useMemo, useState } from 'react';
import { DialogSheet } from '../components/DialogSheet';
import { PRODUCTS } from '../domain/products';
import { simulateCreditScore } from '../domain/scoreSim';
import type { DemoUser } from '../domain/types';
import { formatINR } from '../utils/format';

interface ScoreSimulatorDialogProps {
  user: DemoUser;
  onClose: () => void;
}

export default function ScoreSimulatorDialog({ user, onClose }: ScoreSimulatorDialogProps) {
  const maxCardPaydown = user.accounts.creditUsed ?? 0;
  const maxEmiRed = user.existingEmi;

  const [cardPaydown, setCardPaydown] = useState(0);
  const [emiReduction, setEmiReduction] = useState(0);
  const [missedPayment, setMissedPayment] = useState(false);
  const [hardInquiries, setHardInquiries] = useState(0);

  const result = useMemo(
    () =>
      simulateCreditScore(user, PRODUCTS, {
        cardPaydownAmount: cardPaydown,
        emiReductionAmount: emiReduction,
        missedPayment,
        hardInquiries,
      }),
    [user, cardPaydown, emiReduction, missedPayment, hardInquiries]
  );

  return (
    <DialogSheet
      open
      onClose={onClose}
      title="Credit Score Simulator"
      footer={
        <button type="button" className="btn btn-accent" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="nw-box" role="note">
        <strong>Illustrative simulation</strong>
        <span className="menu-profile-meta">
          This demo model estimates how utilisation, EMIs, and inquiries may shift your score (±60 pts max). It is not an official bureau score.
        </span>
      </div>

      <div className="total-payable-box">
        <div>
          <div className="menu-profile-meta">Simulated score</div>
          <strong className="tabular-nums" data-testid="sim-score-value" style={{ fontSize: 28 }}>
            {result.simulatedScore}
          </strong>
          <span className="menu-profile-meta" style={{ marginLeft: 8 }}>
            ({result.delta >= 0 ? `+${result.delta}` : result.delta} pts from {result.baseScore})
          </span>
        </div>
        <span className="status-pill pill-neutral">
          Utilisation: {result.utilisationAfter}% ({result.utilisationBandAfter})
        </span>
      </div>

      {maxCardPaydown > 0 ? (
        <div className="range-wrap">
          <div className="menu-profile-meta">
            Current card balance: {formatINR(maxCardPaydown)}
          </div>
          <div className="range-header">
            <label htmlFor="sim-card-paydown" className="field-label">Pay down card balance</label>
            <span className="range-value-pill">{formatINR(cardPaydown)}</span>
          </div>
          <input
            id="sim-card-paydown"
            type="range"
            className="range-input"
            min={0}
            max={maxCardPaydown}
            step={5000}
            value={cardPaydown}
            onChange={(e) => setCardPaydown(Number(e.target.value))}
          />
        </div>
      ) : null}

      {maxEmiRed > 0 ? (
        <div className="range-wrap">
          <div className="range-header">
            <label htmlFor="sim-emi-red" className="field-label">Reduce monthly EMIs by</label>
            <span className="range-value-pill">{formatINR(emiReduction)}/mo</span>
          </div>
          <input
            id="sim-emi-red"
            type="range"
            className="range-input"
            min={0}
            max={maxEmiRed}
            step={5000}
            value={emiReduction}
            onChange={(e) => setEmiReduction(Number(e.target.value))}
          />
        </div>
      ) : null}

      <div className="range-wrap">
        <div className="range-header">
          <label htmlFor="sim-inquiries" className="field-label">Recent hard inquiries</label>
          <span className="range-value-pill">{hardInquiries}</span>
        </div>
        <input
          id="sim-inquiries"
          type="range"
          className="range-input"
          min={0}
          max={4}
          step={1}
          value={hardInquiries}
          onChange={(e) => setHardInquiries(Number(e.target.value))}
        />
      </div>

      <label className="compare-label" style={{ justifyContent: 'flex-start', paddingInline: 0 }}>
        <input
          type="checkbox"
          checked={missedPayment}
          onChange={(e) => setMissedPayment(e.target.checked)}
        />
        <span>Simulate a missed payment (−45 pts)</span>
      </label>

      <div className="nw-box">
        <h3 className="nw-box-heading">Impact on Loan Eligibility</h3>
        {result.loanEligibility.map(({ loan, before, after }) => (
          <div key={loan.id} className="nw-row">
            <span className="nw-row-label">{loan.name}</span>
            <span className="nw-row-val">
              {before.result === 'already_holds'
                ? 'Already holds'
                : `${before.result === 'eligible' ? 'Eligible' : 'Not eligible'} → ${
                    after.result === 'eligible' ? `Eligible (up to ${formatINR(after.maxAmount)})` : 'Not eligible'
                  }`}
            </span>
          </div>
        ))}
      </div>
    </DialogSheet>
  );
}
