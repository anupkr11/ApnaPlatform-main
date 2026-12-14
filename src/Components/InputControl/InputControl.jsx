import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';

export default function InputControl({ id, label, ...props }) {
  return (
    <Form.Group as={Row} controlId={id} className="mb-2">
      <Form.Label column sm={3}>{label}</Form.Label>
      <Col sm={9}>
        <Form.Control {...props} />
      </Col>
    </Form.Group>
  );
}
