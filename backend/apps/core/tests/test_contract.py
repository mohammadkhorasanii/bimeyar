"""The generated schema of the code must agree with docs/api/openapi.yaml."""

import pytest
from drf_spectacular.generators import SchemaGenerator

from conftest import Contract, object_fields

contract = Contract()
generated = SchemaGenerator().get_schema(request=None, public=True)
OPERATIONS = [
    (path, method)
    for path, operations in generated["paths"].items()
    for method in operations
]


def fields(document, content):
    if not content:
        return None
    ((media_type, body),) = content.items()
    if media_type == "application/octet-stream":
        return media_type
    schema = body["schema"]
    if schema.get("type") == "array":
        return media_type, "array", _names(document, schema["items"])
    return media_type, _names(document, schema)


def _names(document, schema):
    properties, required = object_fields(document, schema)
    names = {name: None for name in properties}
    results = properties.get("results")
    if results:
        # The items of a paginated list.
        names["results"] = _names(document, results["items"])
    return names, required


def parameters(resolve, operation):
    return {
        (parameter["in"], parameter["name"])
        for parameter in map(resolve, operation.get("parameters", []))
    }


@pytest.mark.parametrize(("path", "method"), OPERATIONS)
def test_operation_matches_contract(path, method):
    code = generated["paths"][path][method]
    documented = contract.document["paths"][path][method]

    assert code["operationId"] == documented["operationId"]
    assert parameters(lambda node: node, code) == parameters(
        contract.resolve, documented
    )
    assert fields(generated, code.get("requestBody", {}).get("content")) == fields(
        contract.document, documented.get("requestBody", {}).get("content")
    )
    for status, response in code["responses"].items():
        expected = contract.resolve(documented["responses"][status])
        assert fields(generated, response.get("content")) == fields(
            contract.document, expected.get("content")
        )
