"""The generated schema of the code must agree with docs/api/openapi.yaml."""

import pytest
from drf_spectacular.generators import SchemaGenerator

from conftest import Contract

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
    schema = content["application/json"]["schema"]
    while "$ref" in schema:
        name = schema["$ref"].rsplit("/", 1)[1]
        schema = document["components"]["schemas"][name]
    return set(schema["properties"]), set(schema.get("required", []))


@pytest.mark.parametrize(("path", "method"), OPERATIONS)
def test_operation_matches_contract(path, method):
    code = generated["paths"][path][method]
    documented = contract.document["paths"][path][method]

    assert code["operationId"] == documented["operationId"]
    assert fields(generated, code.get("requestBody", {}).get("content")) == fields(
        contract.document, documented.get("requestBody", {}).get("content")
    )
    for status, response in code["responses"].items():
        expected = contract.resolve(documented["responses"][status])
        assert fields(generated, response.get("content")) == fields(
            contract.document, expected.get("content")
        )
